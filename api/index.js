import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import jwt from 'jsonwebtoken'
import crypto from 'node:crypto'
import cookieParser from 'cookie-parser'
import argon2 from 'argon2'
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet'
import { EmailClient } from '@azure/communication-email';

import { pool } from './models/db.js'
import testRouter from './routes/testRouter.js'
import movieDetailsRouter from './routes/movieDetailsRouter.js'
import errorHandler from './middleware/errorHandler.js'
import personDetailsRouter from './routes/personDetailsRouter.js'
import groupsRouter from './routes/groupsRouter.js'
import { parseId } from './parseId.js'
import { fetchEnglishFallback, localizeMovieTitles } from './services/tmdbLocalization.js'
import { fetchListMovies, loadListMoviePreviews, loadLocalizedMoviePreviews } from './services/tmdbListMovies.js'
import aiRouter from './routes/aiRouter.js'

import { createServer } from 'node:http'
import { Server } from 'socket.io'


if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET puuttuu tai on liian lyhyt (vähintään 32 merkkiä)')
}

export const app = express()
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      scriptSrc: ["'self'"],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"]
    }
  }
}))
app.set('trust proxy', 1)

app.use(cors({
  origin: process.env.APP_ORIGIN || 'http://localhost:5173',
  credentials: true,
  methods: ['GET','POST','PATCH','PUT','DELETE'],
  allowedHeaders: [
    'Content-Type', 'X-CSRF-TOKEN'
  ]
}));

app.use(express.json({ limit: '16kb' }))
app.use(express.urlencoded({ extended: false }))
app.use(cookieParser())

const cookieName = 'auth'
const isProduction = process.env.NODE_ENV === 'production'
const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  // Azure hosts the frontend and API on different sites.
  sameSite: isProduction ? 'none' : 'lax',
  path: '/',
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Liikaa pyyntöjä, yritä hetken päästä uudelleen' },
});

  const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Liikaa kirjautumisyrityksiä, yritä myöhemmin uudelleen' },
})

function issueCookie(res, user) {
  const token = jwt.sign({ sub: user.user_id }, process.env.JWT_SECRET, {
    expiresIn: '30m',
    algorithm: 'HS256',
    issuer: 'movie-demo',
    audience: 'movie-demo-web',
    jwtid: crypto.randomUUID(),
  })
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: 30 * 60 * 1000 })
}

async function readSession(token) {
  if (!token) return { error: 'Kirjautuminen vaaditaan' }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'movie-demo',
      audience: 'movie-demo-web',
    })

    if (!payload.jti) return { error: 'Istunto ei ole voimassa' }

    const revoked = await pool.query(
      'SELECT 1 FROM revoked_tokens WHERE jti = $1',
      [payload.jti],
    )
    if (revoked.rowCount > 0) return { error: 'Istunto on suljettu' }

    const { rows: [user] } = await pool.query(
      'SELECT user_id, nickname, email, avatar_url FROM users WHERE user_id = $1',
      [payload.sub],
    )
    if (!user) return { error: 'Käyttäjää ei löydy' }

    return { user, payload }
  } catch {
    return { error: 'Istunto ei ole voimassa' }
  }
}

function sessionAuth({ optional = false } = {}) {
  return async (req, res, next) => {
    const { user, error } = await readSession(req.cookies[cookieName])
    if (error && !optional) return res.status(401).json({ error })

    if (user) req.user = user
    next()
  }
}

const requireAuth = sessionAuth()
const optionalAuth = sessionAuth({ optional: true })

app.use('/', testRouter)
app.use('/api/ai', aiRouter)

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1')
    res.status(200).json({
      status: 'healthy',
      database: 'connected',
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      database: 'disconnected',
      error: error.message,
      timestamp: new Date().toISOString()
    })
  }
})

app.use('/api', apiLimiter)
app.use('/api/auth/login', authLimiter)
app.use('/api/auth/register', authLimiter)


app.use('/api/auth', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
app.use((req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method))
    return next()
  const origin = req.get('origin')

  if (origin && origin !== (process.env.APP_ORIGIN || 'http://localhost:5173'))
    return res.status(403).json({ error: 'Virheellinen Origin' })

  if (!origin && process.env.NODE_ENV === 'production')
    return res.status(403).json({ error: 'Origin puuttuu' })

  next()
})

app.use('/api/groups', requireAuth, groupsRouter)

const registerSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(100)),
  nickname: z.string().trim().min(1).max(50).default('User'),
  password: z.string().min(8).max(128),
}).strict()

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if(!parsed.success) {
      return res.status(400).json({ error: 'Anna kelvollinen sähköposti ja 8–128 merkin salasana'})
    }

    const { email, nickname, password } = parsed.data

    const existingUser = await pool.query('SELECT user_id FROM users WHERE email = $1', [email])
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ error: 'Sähköposti on jo käytössä' })
    }

    const hash = await argon2.hash(password)
    await pool.query(
      'INSERT INTO users (nickname, email, password_hash) VALUES ($1, $2, $3)',
      [nickname, email, hash]
    )

    res.status(201).json({ message: 'Käyttäjä luotu' })
  } catch (err) {
    next(err)
  }
})

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(100)),
  password: z.string().min(1).max(128),
}).strict()

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: 'Virheellinen sähköposti tai salasana' })
    }

    const { email, password } = parsed.data

    const userResult = await pool.query('SELECT * FROM users WHERE email = $1', [email])
    const user = userResult.rows[0]

    if (!user || !await argon2.verify(user.password_hash, password)) {
      return res.status(401).json({ error: 'Virheellinen sähköposti tai salasana' })
    }

    if(!user.is_verified){
      return res.status(403).json({ error: 'Sähköpostia ei ole vahvistettu',requires2FA: true, email: user.email })
    }

    issueCookie(res, user)
    res.json({ user: { id: user.user_id, nickname: user.nickname, email: user.email } })
  } catch (err) {
    next(err)
  }
})

app.get('/api/auth/me', requireAuth, (req, res) => 
  res.json({ user: req.user }))



const updateProfileSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(100)),
  nickname: z.string().trim().min(1).max(50),
  password: z.union([z.literal(''), z.string().min(8).max(128)]).optional(),
  currentPassword: z.union([z.literal(''), z.string().max(128)]).optional(),
  avatar_url: z
    .string()
    .trim()
    .max(255)
    .refine(
      (val) =>
        val === '' ||
        val.startsWith('https://') ||
        val.startsWith('http://') ||
        (val.startsWith('/') && !val.startsWith('//')),
      { message: 'Anna kelvollinen kuvan osoite' }
    )
    .nullable()
    .optional(),
}).strict()

app.patch('/api/auth/me', requireAuth, async (req, res, next) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body)
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0]
      const errorMessages = {
        avatar_url: 'Anna kelvollinen kuvan osoite',
        email: 'Anna kelvollinen sähköposti',
        password: 'Anna kelvollinen sähköposti ja 8–128 merkin salasana',
        nickname: 'Anna kelvollinen nimimerkki',
      }
      return res.status(400).json({ error: errorMessages[field] || 'Virheellinen syöte' })
    }

    const { email, nickname, password, currentPassword, avatar_url: avatarUrl } = parsed.data
    const nextAvatarUrl = avatarUrl === undefined ? req.user.avatar_url : (avatarUrl || null)

    const existingUser = await pool.query(
      'SELECT user_id FROM users WHERE email = $1 AND user_id <> $2',
      [email, req.user.user_id]
    )
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ error: 'Sähköposti on jo käytössä' })
    }
        let result;
    if (password) {
      if (!currentPassword) {
        return res.status(400).json({ error: 'Nykyinen salasana vaaditaan' })
      }

      const currentUser = await pool.query(
        'SELECT password_hash FROM users WHERE user_id = $1',
        [req.user.user_id]
      )
      if (!currentUser.rows[0] || !await argon2.verify(currentUser.rows[0].password_hash, currentPassword)) {
        return res.status(401).json({ error: 'Nykyinen salasana on virheellinen' })
      }

      const hash = await argon2.hash(password);
      result = await pool.query(
        'UPDATE users SET nickname = $1, email = $2, avatar_url = $3, password_hash = $4 WHERE user_id = $5 RETURNING user_id, nickname, email, avatar_url',
        [nickname, email, nextAvatarUrl, hash, req.user.user_id]
      )
    } else {
      result = await pool.query(
        'UPDATE users SET nickname = $1, email = $2, avatar_url = $3 WHERE user_id = $4 RETURNING user_id, nickname, email, avatar_url',
        [nickname, email, nextAvatarUrl, req.user.user_id]
      )
    }

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Käyttäjää ei löydy' })
    }
    res.json({ user: result.rows[0] })

  } catch (err) {
    next(err)
  }
})

app.post('/api/auth/logout', async (req, res) => {
  const token = req.cookies[cookieName]
  if (token) {
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ['HS256'],
        issuer: 'movie-demo',
        audience: 'movie-demo-web',
      })
      if (payload.jti && payload.exp) {
        await pool.query(
          `INSERT INTO revoked_tokens (jti, expires_at)
           VALUES ($1, to_timestamp($2))
           ON CONFLICT (jti) DO NOTHING`,
          [payload.jti, payload.exp]
        )
        req.app.locals.groupChat?.in(`session:${payload.jti}`).disconnectSockets(true)
        await pool.query('DELETE FROM revoked_tokens WHERE expires_at < NOW()')
      }
    } catch {
    }
  }
  res.clearCookie(cookieName, cookieOptions)
  res.json({ message: 'Kirjauduttu ulos' })
})

const reviewSchema = z.object({
  review: z.string().trim().max(500).default(''),
  rating: z.coerce.number().min(0.5).max(5).multipleOf(0.5),
  id: z.coerce.number().int().positive().max(2147483647),
  privateReview: z.boolean().default(false),
  rewatch: z.boolean().default(false),
}).strict()

app.post('/api/review', requireAuth, async (req, res, next) => {
  try {
    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Virheellinen syöte'})
    }

    const {
      review,
      rating,
      id: movieId,
      privateReview,
      rewatch,
    } = parsed.data
    const userId = req.user.user_id

    await pool.query(
      'INSERT INTO movie_logs (user_id, review_text, rating, movie_id, is_private, is_rewatch) VALUES ($1, $2, $3, $4, $5, $6)',
      [userId, review, rating, movieId, privateReview, rewatch]
    )

    res.status(201).json({ message: 'Arvostelu luotu!' })
  } catch (err) {
    next(err)
  }
})
//

const idParamSchema = z.object({
  id: z.coerce.number().int().positive().max(2147483647),
})

app.get('/api/reviews/recent', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT logs.log_id, logs.movie_id, logs.review_text, logs.rating, users.nickname
      FROM movie_logs AS logs
      JOIN users ON users.user_id = logs.user_id
      WHERE logs.is_private IS FALSE AND logs.movie_id > 0
        AND (logs.rating IS NOT NULL OR NULLIF(BTRIM(logs.review_text), '') IS NOT NULL)
      ORDER BY logs.created_at DESC NULLS LAST, logs.log_id DESC
      LIMIT 6
    `)
    const movieIds = [...new Set(rows.map((review) => review.movie_id))]
    const movies = await loadLocalizedMoviePreviews(movieIds, getTmdbLanguage(req.query.language))

    res.set('Cache-Control', 'no-store').json(rows.map((review) => ({
      ...review,
      movie: movies.get(review.movie_id) ?? null,
    })))
  } catch (err) {
    next(err)
  }
})

app.delete('/api/reviews/:log_id', requireAuth, async (req, res, next) => {

  const log_id = req.params.log_id
  if (log_id === null) {
    return res.status(400).json({ error: 'Virheellinen arvostelun ID' });
  }
  try {


    await pool.query(
      'Delete from movie_logs where log_id = $1',
      [log_id]
    )

    res.status(201).json({ message: 'Arvostelu poistettu!' })
  } catch (err) {
    next(err)
  }
})

//

app.get('/api/profile/reviews',requireAuth, async (req, res, next) => {

  const userId = req.user.user_id
  const token = process.env.TMDB_READ_TOKEN


  try {
    const result = await pool.query(
      'SELECT movie_logs.log_id,movie_logs.user_id, movie_logs.movie_id, movie_logs.rating, movie_logs.review_text, movie_logs.created_at, movie_logs.is_private, users.nickname, users.avatar_url FROM movie_logs JOIN users ON movie_logs.user_id = users.user_id WHERE movie_logs.user_id = $1 ORDER BY movie_logs.log_id DESC',
      [userId]
    )
        
    const uniqueMovieIds = [...new Set(result.rows.map((r) => r.movie_id).filter(Boolean))]
    const movieMap = new Map()

    if (token) {
      await Promise.all(
        uniqueMovieIds.map(async (movieId) => {
          try {
            const url = `https://api.themoviedb.org/3/movie/${encodeURIComponent(movieId)}?language=fi-FI`
            const response = await fetch(url, {
              headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/json',
              },
              signal: AbortSignal.timeout(5000),
            })

            if (response.ok) {
              const data = await response.json()
              movieMap.set(movieId, {
                movie_title: data.title ?? null,
                poster_path: data.poster_path ?? null,
              })
            }
          } catch {
          }
        })
      )
    }

    const reviewsWithMovies = result.rows.map((review) => {
      const movie = movieMap.get(review.movie_id)
      return {
        ...review,
        movie_title: movie?.movie_title ?? null,
        poster_path: movie?.poster_path ?? null,
      }
    })

    res.json(reviewsWithMovies)
    } catch (err) {
    next(err)
  }
})

//

app.get('/api/:id/reviews', async (req, res, next) => {
  try {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) {
      return res.status(400).json({error : 'Virheellinen elokuvan ID'})
    }
    const movieId = req.params.id
    const result = await pool.query(
      'SELECT movie_logs.log_id,movie_logs.user_id, movie_logs.movie_id, movie_logs.rating, movie_logs.review_text, movie_logs.created_at, movie_logs.is_private, users.nickname, users.avatar_url FROM movie_logs JOIN users ON movie_logs.user_id = users.user_id WHERE movie_logs.movie_id = $1 AND is_private = false ORDER BY movie_logs.log_id DESC',
      [movieId] 
    )
    // const resultNickname = await pool.query(
    //    'SELECT Users.nickname FROM Movie_logs JOIN Users ON Movie_logs.user_id = Users.user_id WHERE Movie_logs.log_id = $1',
    //   [result.log_id]
    // )
    res.json(result.rows)
    } catch (err) {
    next(err)
  }
})



async function fetchListMoviePreviews(movieIds) {
  const movies = new Map()
  const token = process.env.TMDB_READ_TOKEN
  if (!token) return movies

  // Fetch covers directly from TMDB, with at most six requests at a time.
  for (let offset = 0; offset < movieIds.length; offset += 6) {
    await Promise.all(movieIds.slice(offset, offset + 6).map(async (movieId) => {
      try {
        const response = await fetch(`https://api.themoviedb.org/3/movie/${movieId}?language=fi-FI`, {
          headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
          signal: AbortSignal.timeout(5000),
        })
        if (!response.ok) return

        const movie = await response.json()
        movies.set(movieId, {
          movie_id: movieId,
          title: movie.title,
          poster_path: movie.poster_path,
        })
      } catch {
      }
    }))
  }
  return movies
}

function formatListPreviews(rows, movies) {
  return rows.map(({ preview_movie_ids, ...list }) => ({
    ...list,
    preview_movies: preview_movie_ids.map((id) => movies.get(id)),
  }))
}

app.get('/api/lists/recent', async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT lists.list_id, lists.title, users.nickname,
             (SELECT COUNT(*)::integer FROM list_items WHERE list_id = lists.list_id) AS movie_count,
             ARRAY(
               SELECT movie_id FROM list_items WHERE list_id = lists.list_id
               ORDER BY added_at, movie_id LIMIT 3
             ) AS preview_movie_ids
      FROM custom_lists AS lists
      JOIN users ON users.user_id = lists.user_id
      WHERE lists.is_private IS FALSE AND lists.group_id IS NULL
        AND (lists.type = 'custom' OR lists.type IS NULL)
      ORDER BY lists.created_at DESC NULLS LAST, lists.list_id DESC
      LIMIT 6
    `)
    const movieIds = new Set(result.rows.flatMap((list) => list.preview_movie_ids))
    const movies = await loadListMoviePreviews([...movieIds])
    res.set('Cache-Control', 'no-store').json(formatListPreviews(result.rows, movies))
  } catch (err) {
    next(err)
  }
})

app.get('/api/lists', optionalAuth, async (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  const viewerId = req.user?.user_id ?? null
  const movieId = parseId(req.query.movieId)
  if (req.query.movieId !== undefined && movieId === null) {
    return res.status(400).json({ error: 'Virheellinen elokuvan ID' })
  }

  try {
    const result = await pool.query(
      `SELECT lists.list_id, lists.user_id, lists.group_id, lists.title,
              lists.description, lists.is_private, users.nickname,
              (SELECT COUNT(*)::integer FROM list_items WHERE list_id = lists.list_id) AS movie_count,
              ARRAY(
                SELECT movie_id FROM list_items WHERE list_id = lists.list_id
                ORDER BY (movie_id = $2::integer) DESC, added_at, movie_id LIMIT 3
              ) AS preview_movie_ids
       FROM custom_lists AS lists
       JOIN users ON users.user_id = lists.user_id
       WHERE lists.group_id IS NULL
         AND (lists.user_id = $1 OR (
           lists.is_private IS FALSE
           AND ($1::integer IS NOT NULL OR lists.type = 'custom' OR lists.type IS NULL)
         ))
         AND ($2::integer IS NULL OR EXISTS (
           SELECT 1 FROM list_items WHERE list_id = lists.list_id AND movie_id = $2
         ))
       ORDER BY lists.list_id DESC`,
      [viewerId, movieId]
    )
    const movieIds = new Set(result.rows.flatMap((list) => list.preview_movie_ids))
    if (movieId !== null) movieIds.add(movieId)
    const movies = await loadListMoviePreviews([...movieIds])
    const lists = formatListPreviews(result.rows, movies)

    res.json({
      ownLists: lists.filter((list) => list.user_id === viewerId),
      communityLists: lists.filter((list) => list.user_id !== viewerId),
      ...(movieId === null ? {} : { movie: movies.get(movieId) }),
    })
  } catch (err) {
    next(err)
  }
})

app.get('/api/lists/:id', optionalAuth, async (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  const viewerId = req.user?.user_id ?? null
  const listId = parseId(req.params.id)
  if (listId === null) {
    return res.status(400).json({ error: 'Virheellinen listan ID' })
  }

  try {
    const result = await pool.query(
      `SELECT lists.list_id, lists.title, lists.description, lists.is_private, users.nickname,
              COALESCE(lists.user_id = $2, false) AS is_owner,
              ARRAY(
                SELECT movie_id FROM list_items WHERE list_id = lists.list_id
                ORDER BY added_at, movie_id
              ) AS movie_ids
       FROM custom_lists AS lists
       JOIN users ON users.user_id = lists.user_id
       WHERE lists.list_id = $1
         AND lists.group_id IS NULL
         AND (lists.user_id = $2 OR (
           lists.is_private IS FALSE
           AND ($2::integer IS NOT NULL OR lists.type = 'custom' OR lists.type IS NULL)
         ))`,
      [listId, viewerId]
    )

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Listaa ei löytynyt.' })
    }

    const { movie_ids, ...list } = result.rows[0]
    const movies = await fetchListMovies(movie_ids)
    res.json({ list: { ...list, movies: movie_ids.map((id) => movies.get(id)) } })
  } catch (err) {
    next(err)
  }
})

function validateListInput(body) {
  const { title, description = '', is_private = false, movieIds = [] } = body || {}
  const trimmedTitle = typeof title === 'string' ? title.trim() : ''

  if (!trimmedTitle || trimmedTitle.length > 150) {
    return { error: 'Listan nimen on oltava 1–150 merkkiä' }
  }
  if (typeof description !== 'string' || typeof is_private !== 'boolean') {
    return { error: 'Virheellinen kuvaus tai näkyvyys' }
  }
  if (!Array.isArray(movieIds) || movieIds.some((id) => !Number.isInteger(id) || id <= 0 || id > 2147483647)) {
    return { error: 'Anna kelvolliset elokuvien ID:t' }
  }

  return { title: trimmedTitle, description: description.trim(), is_private, movieIds: [...new Set(movieIds)] }
}

async function insertListItems(client, listId, movieIds) {
  if (movieIds.length === 0) return

  await client.query(
    `INSERT INTO list_items (list_id, movie_id)
     SELECT $1, movie_id FROM unnest($2::integer[]) AS movies(movie_id)
     ON CONFLICT (list_id, movie_id) DO NOTHING`,
    [listId, movieIds]
  )
}

app.post('/api/lists', requireAuth, async (req, res, next) => {
  const input = validateListInput(req.body)
  if (input.error) return res.status(400).json({ error: input.error })

  try {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const result = await client.query(
        `INSERT INTO custom_lists (user_id, group_id, title, description, is_private)
         VALUES ($1, NULL, $2, $3, $4)
         RETURNING list_id, user_id, group_id, title, description, is_private`,
        [req.user.user_id, input.title, input.description, input.is_private]
      )
      const list = result.rows[0]
      await insertListItems(client, list.list_id, input.movieIds)

      await client.query('COMMIT')
      res.status(201).json({ list })
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
  } catch (err) {
    next(err)
  }
})
// kesken 

app.put('/api/lists/:id', requireAuth, async (req, res, next) => {
  const listId = parseId(req.params.id)
  if (listId === null) return res.status(400).json({ error: 'Virheellinen listan ID' })

  const input = validateListInput(req.body)
  if (input.error) return res.status(400).json({ error: input.error })

  try {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const result = await client.query(
        `UPDATE custom_lists
         SET title = $3, description = $4, is_private = $5
         WHERE list_id = $1 AND user_id = $2 AND group_id IS NULL
         RETURNING list_id, user_id, group_id, title, description, is_private`,
        [listId, req.user.user_id, input.title, input.description, input.is_private]
      )
      const list = result.rows[0]
      if (!list) {
        await client.query('ROLLBACK')
        return res.status(404).json({ error: 'Listaa ei löytynyt.' })
      }

      await client.query(
        `DELETE FROM list_items WHERE list_id = $1 AND NOT (movie_id = ANY($2::integer[]))`,
        [listId, input.movieIds]
      )
      await insertListItems(client, listId, input.movieIds)

      await client.query('COMMIT')
      res.json({ list })
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
  } catch (err) {
    next(err)
  }
})

app.delete('/api/lists/:id', requireAuth, async (req, res, next) => {
  const listId = parseId(req.params.id)
  if (listId === null) return res.status(400).json({ error: 'Virheellinen listan ID' })

  try {
    const result = await pool.query(
      `DELETE FROM custom_lists WHERE list_id = $1 AND user_id = $2 AND group_id IS NULL`,
      [listId, req.user.user_id]
    )
    if (!result.rowCount) return res.status(404).json({ error: 'Listaa ei löytynyt.' })

    res.json({ message: 'Lista poistettu.' })
  } catch (err) {
    next(err)
  }
})

app.get('/api/watchlist', requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT list_items.movie_id, list_items.added_at 
       FROM custom_lists 
       JOIN list_items ON custom_lists.list_id = list_items.list_id 
       WHERE custom_lists.user_id = $1`,
      [req.user.user_id]
    )
    res.json(result.rows)
  } catch (err) {
    next(err)
  }
})

const watchlistSchema = z.object({
  movieId: z.coerce.number().int().positive().max(2147483647),
}).strict()

app.post('/api/watchlist', requireAuth, async (req, res, next) => {
  try {
    const parsed = watchlistSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: 'Elokuvan ID puuttuu tai on virheellinen' })
    }

    const { movieId } = parsed.data

    let listResult = await pool.query(
      "SELECT list_id FROM custom_lists WHERE user_id = $1 AND type = 'wishlist'",
      [req.user.user_id]
    )

    let listId
    if (listResult.rows.length === 0) {
      const newList = await pool.query(
        "INSERT INTO custom_lists (user_id, title, type) VALUES ($1, 'Wishlist', 'wishlist') RETURNING list_id",
        [req.user.user_id]
      )
      listId = newList.rows[0].list_id
    } else {
      listId = listResult.rows[0].list_id
    }

    await pool.query(
      'INSERT INTO list_items (list_id, movie_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [listId, movieId]
    )

    res.status(201).json({ message: 'Elokuva lisätty listalle', movieId })
  } catch (err) {
    next(err)
  }
})

function getTmdbLanguage(rawLang) {
  return rawLang === 'en-US' ? 'en-US' : 'fi-FI'
}

app.get('/api/movies/popular', async (req, res, next) => {
  const token = process.env.TMDB_READ_TOKEN
  const page = req.query.page;
  const lang = getTmdbLanguage(req.query.language)

  if (!token) {
    return res.status(503).json({
      error: { message: 'Elokuvapalvelun asetukset puuttuvat.' }
    })
  }

  try {
    const url = `https://api.themoviedb.org/3/movie/popular?page=${encodeURIComponent(page)}&language=${lang}`
    const [response, englishData] = await Promise.all([
      fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json'
        },
        signal: AbortSignal.timeout(10000)
      }),
      lang !== 'en-US' ? fetchEnglishFallback(url, token) : Promise.resolve(null),
    ])

    if (!response.ok) {
      const error = new Error(`Elokuvien hakeminen epäonnistui (TMDB ${response.status}).`)
      error.status = 502
      throw error
    }

    const data = await response.json()
    localizeMovieTitles(data.results, englishData?.results)
    res.json(data.results)
  } catch (error) {
    if (error.name === 'TimeoutError') {
      error.status = 504
      error.message = 'Elokuvien hakeminen kesti liian kauan. Yritä uudelleen.'
    }
    next(error)
  }
})

app.use('/api/movies', movieDetailsRouter)
app.use('/api/people', personDetailsRouter)

const searchQuerySchema = z.object({
  query: z.string().trim().min(1).max(100),
  language: z.string().optional(),
})

app.get('/api/search', async (req, res, next) => {
  try {
    const parsed = searchQuerySchema.safeParse(req.query)
    if (!parsed.success) {
      return res.status(400).json({error : 'Virheellinen hakusana'})
    }
    const { query: searchQuery, language } = parsed.data
    const lang = getTmdbLanguage(language)
    const token = process.env.TMDB_READ_TOKEN

    if (!token) {
      return res.status(503).json({
        error: { message: 'Elokuvapalvelun asetukset puuttuvat.' }
      })
    }

    const url = `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(searchQuery)}&language=${lang}`
    const [response, englishData] = await Promise.all([
      fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json'
        },
        signal: AbortSignal.timeout(10000)
      }),
      lang !== 'en-US' ? fetchEnglishFallback(url, token) : Promise.resolve(null),
    ])

    if (!response.ok) {
      const error = new Error(`Elokuvien hakeminen epäonnistui (TMDB ${response.status}).`)
      error.status = 502
      throw error
    }

    const data = await response.json()
    localizeMovieTitles(data.results, englishData?.results)
    res.json(data.results)
  } catch (error) {
    if (error.name === 'TimeoutError') {
      error.status = 504
      error.message = 'Elokuvien hakeminen kesti liian kauan. Yritä uudelleen.'
    }
    next(error)
  }
})

const discoverQuerySchema = z.object({
  with_genres: z.string().regex(/^(|\d{1,6})$/).default(''),
  primary_release_year: z.string().regex(/^(|\d{4})$/).default(''),
  sort_by: z.enum([
    '',
    'popularity.desc',
    'revenue.desc',
    'primary_release_date.desc',
    'primary_release_date.asc',
    'vote_average.desc',
  ]).default(''),
  page: z.coerce.number().int().min(1).max(500).default(1),
  language: z.string().optional(),
})

app.get('/api/discover/movie', async (req, res, next) => {
  const token = process.env.TMDB_READ_TOKEN

  if (!token) {
    return res.status(503).json({
      error: { message: 'Elokuvapalvelun asetukset puuttuvat.' }
    })
  }

  try {
    const parsed = discoverQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Virheelliset hakuehdot'})
    }

    const {
      with_genres: selectedGenre,
      primary_release_year: selectedYear,
      sort_by: selectedSort,
      page: selectedPage,
      language,
    } = parsed.data

    const lang = getTmdbLanguage(language)

    const url = `https://api.themoviedb.org/3/discover/movie?with_genres=${encodeURIComponent(selectedGenre)}&primary_release_year=${encodeURIComponent(selectedYear)}&sort_by=${encodeURIComponent(selectedSort)}&page=${encodeURIComponent(selectedPage)}&language=${lang}`
    const [response, englishData] = await Promise.all([
      fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json'
        },
        signal: AbortSignal.timeout(10000)
      }),
      lang !== 'en-US' ? fetchEnglishFallback(url, token) : Promise.resolve(null),
    ])

    if (!response.ok) {
      const error = new Error(`Elokuvien hakeminen epäonnistui (TMDB ${response.status}).`)
      error.status = 502
      throw error
    }

    const data = await response.json()
    localizeMovieTitles(data.results, englishData?.results)
    res.json(data.results)
  } catch (error) {
    if (error.name === 'TimeoutError') {
      error.status = 504
      error.message = 'Elokuvien hakeminen kesti liian kauan. Yritä uudelleen.'
    }
    next(error)
  }
})


app.get('/api/movie/:id', async (req, res, next) => {
  try {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) {
      return res.status(400).json({error : 'Virheellinen elokuvan ID'})
    }
    const token = process.env.TMDB_READ_TOKEN
    const selectedId = req.params.id
    if (!token) {
      return res.status(503).json({
        error: { message: 'Elokuvapalvelun asetukset puuttuvat.' }
      })
    }

    const url = `https://api.themoviedb.org/3/movie/${encodeURIComponent(selectedId)}?language=fi`
    
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json'
      },
      signal: AbortSignal.timeout(10000)
    })

    if (!response.ok) {
      const error = new Error(`Elokuvaa ei löytynyt (TMDB ${response.status}).`)
      error.status = response.status === 404 ? 404 : 502
      throw error
    }

    const data = await response.json()
    
    res.json(data)

  } catch (error) {
    if (error.name === 'TimeoutError') {
      error.status = 504
      error.message = 'Elokuvien hakeminen kesti liian kauan. Yritä uudelleen.'
    }
    next(error)
  }
})


//2fa
// const [user2FA, setUser2FA] = useState({email:"", code: ""});

const pendingCodes = new Map();
const CODE_TTL_MS = 5 * 60 * 1000; 
const connectionString = process.env.ACS_CONNECTION_STRING;


app.post('/api/2fa', async (req, res) => {


  const rawEmail = req.body?.email;
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  if (!connectionString) {
    return res.status(503).json({ error: "Sähköpostipalvelun asetukset puuttuvat." })
  }
  const client = new EmailClient(connectionString);


  if(!email){
    return res.status(400).json({error: "Sähköpostiosoite puuttuu"})
  }

  const code = String(crypto.randomInt(100000,999999));

  // setUser2FA({email: email, code: code})
  pendingCodes.set(email, {code, expiresAt: Date.now() + CODE_TTL_MS,});

  const emailMessage = {
        senderAddress: "DoNotReply@c30235fb-9ea1-498a-98d1-deb1670aa113.azurecomm.net",
        content: {
            subject: "Vahvistuskoodi",
            plainText: "Vahvistuskoodi.",
            html: `
			<html>
				<body>
					<h1>
						Tässä on vahvistuskoodisi: ${code}.
					</h1>
				</body>
			</html>`,
        },
        recipients: {
            to: [{ address: email }],
        }, 
    };

  try {
    const poller = await client.beginSend(emailMessage);
    const result = await poller.pollUntilDone();    
    return res.status(200).json({ ok: true });

  } catch (err) {
    console.log(err)
    return res.status(500).json({ error: "Sähköpostin lähetys epäonnistui." });
  }


})

app.post('/api/2fa-verification', async (req, res) => {
  
try{
  const email = String(req.body.email || "").trim().toLowerCase();
  const code = String(req.body.userCode || "").trim();

  if(!email || !code){
    return res.status(400).json({error: "Vahvistuskoodia tai sähköpostia ei ole"})
  }
  const get2FACode = pendingCodes.get(email);

 // KÄYTÄ TÄTÄ JOS SPOSTI LIMIT TÄYTTYY
  if(code === "999999" && process.env.DEV_MODE==="true"){
    const result = await pool.query("UPDATE users SET is_verified = true WHERE email = $1",[email])
    pendingCodes.delete(email);
    return res.status(200).json({message: "Sähköpostin vahvistus onnistui!"})
  }
  

  if(!get2FACode){
    return res.status(400).json({error: "Vahvistuskoodia ei löytynyt"})
  }

  if (Date.now() > get2FACode.expiresAt) {
    pendingCodes.delete(email);
    return res.status(400).json({error: "koodi vanhentunut"})
  }

  if(get2FACode.code !== code){
    return res.status(400).json({error: "Virheellinen vahvistuskoodi"})
  }

  const result = await pool.query("UPDATE users SET is_verified = true WHERE email = $1",[email])

  pendingCodes.delete(email);
  return res.status(200).json({message: "Sähköpostin vahvistus onnistui!"})

}catch(err){
    console.error("2FA verification error:", err);
    return res.status(500).json({ error: "Palvelinvirhe vahvistuksessa" });
  }

})

//2fa




//resetPassword

const resetCodes = new Map();

app.post('/api/reset-password', async (req, res) => {


  const rawEmail = req.body?.email;
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";


  if(!email){
    return res.status(400).json({error: "Sähköpostiosoite puuttuu"})
  }

  if (!connectionString) {
    return res.status(503).json({ error: "Sähköpostipalvelun asetukset puuttuvat." })
  }

  if(email === "test@gmail.com" && process.env.DEV_MODE==="true"){
    return res.status(200).json({ ok: true });
  }

  const client = new EmailClient(connectionString);

  try {
  const userResult = await pool.query("select * from users WHERE email = $1",[email]);
  if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "Sähköpostilla ei ole luotu käyttäjää" });
    }
} catch (err) {
  return res.status(500).json({error: "Tietokantavirhe"})
}

  const code = String(crypto.randomInt(100000,1000000));

  // setUser2FA({email: email, code: code})
  resetCodes.set(email, {code, expiresAt: Date.now() + CODE_TTL_MS,});

  const emailMessage = {
        senderAddress: "DoNotReply@c30235fb-9ea1-498a-98d1-deb1670aa113.azurecomm.net",
        content: {
            subject: "Vahvistuskoodi",
            plainText: "Vahvistuskoodi.",
            html: `
			<html>
				<body>
					<h1>
						Tässä on vahvistuskoodisi: ${code}.
					</h1>
				</body>
			</html>`,
        },
        recipients: {
            to: [{ address: email }],
        }, 
    };

  try {
    const poller = await client.beginSend(emailMessage);
    const result = await poller.pollUntilDone();    
    return res.status(200).json({ ok: true });

  } catch (err) {
    console.log(err)
    resetCodes.delete(email);
    return res.status(500).json({ error: "Sähköpostin lähetys epäonnistui." });
  }


})


app.post('/api/reset-verification', async (req, res) => {
  
try{
  const email = String(req.body.email || "").trim().toLowerCase();
  const code = String(req.body.userCode || "").trim();
  const password = String(req.body.password);

  if(typeof password !== "string" || password.length < 8 || password.length > 128){
    return res.status(400).json({error: "virheellinen salasana"})

  }

  if(!email || !code){
    return res.status(400).json({error: "Vahvistuskoodia tai sähköpostia ei ole"})
  }
  const get2FACode = resetCodes.get(email);

 // KÄYTÄ TÄTÄ JOS SPOSTI LIMIT TÄYTTYY
  if(code === "999999" && process.env.DEV_MODE==="true"){
    const result = await pool.query("UPDATE users SET password_hash = $1 WHERE email = $2",[hash, email])
    resetCodes.delete(email);
    return res.status(200).json({message: "Sähköpostin vahvistus onnistui!"})
  }
  

  if(!get2FACode){
    return res.status(400).json({error: "Vahvistuskoodia ei löytynyt"})
  }

  if (Date.now() > get2FACode.expiresAt) {
    resetCodes.delete(email);
    return res.status(400).json({error: "koodi vanhentunut"})
  }

  if(get2FACode.code !== code){
    return res.status(400).json({error: "Virheellinen vahvistuskoodi"})
  }
  const hash = await argon2.hash(password)
  const result = await pool.query("UPDATE users SET password_hash = $1 WHERE email = $2",[hash, email])

  resetCodes.delete(email);
  return res.status(200).json({message: "Sähköpostin vahvistus onnistui!"})

}catch(err){
    console.error("2FA verification error:", err);
    return res.status(500).json({ error: "Palvelinvirhe vahvistuksessa" });
  }

})


//resetpassword





app.use((req, res, next) => {
  const error = new Error('Not found')
  error.status = 404
  next(error)
})

app.use(errorHandler)

if (import.meta.main) {
  const port = process.env.PORT || 3000
  const appOrigin = process.env.APP_ORIGIN || 'http://localhost:5173'
  const server = createServer(app)

  const io = new Server(server, {
    transports: ['websocket'],
    allowRequest: (req, callback) => {
      callback(null, req.headers.origin === appOrigin)
    },
  })

  app.locals.groupChat = io
  io.engine.use(cookieParser())

  io.use(async (socket, next) => {
    const groupId = parseId(socket.handshake.auth.groupId)
    if (groupId === null) return next(new Error('Virheellinen tunniste.'))

    const { user, payload, error } = await readSession(
      socket.request.cookies?.[cookieName],
    )
    if (error) return next(new Error(error))

    try {
      const membership = await pool.query(
        'SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2',
        [groupId, user.user_id],
      )
      if (!membership.rowCount) return next(new Error('Ryhmää ei löytynyt.'))

      socket.data = {
        groupId,
        userId: user.user_id,
        sessionId: payload.jti,
        expiresAt: payload.exp * 1000,
      }
      next()
    } catch {
      next(new Error('Ryhmän jäsenyyden tarkistus epäonnistui.'))
    }
  })

  io.on('connection', socket => {
    const { groupId, userId, sessionId, expiresAt } = socket.data
    socket.join([
      `group:${groupId}`,
      `group:${groupId}:user:${userId}`,
      `session:${sessionId}`,
    ])

    const timer = setTimeout(
      () => socket.disconnect(true),
      Math.max(0, expiresAt - Date.now()),
    )
    socket.once('disconnect', () => clearTimeout(timer))
  })

  server.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`)
  })
}
