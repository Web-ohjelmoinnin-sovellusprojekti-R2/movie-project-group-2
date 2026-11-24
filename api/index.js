import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import jwt from 'jsonwebtoken'
import cookieParser from 'cookie-parser'
import argon2 from 'argon2'

import { pool } from './models/db.js'
import testRouter from './routes/testRouter.js'
import movieDetailsRouter from './routes/movieDetailsRouter.js'
import errorHandler from './middleware/errorHandler.js'

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET puuttuu tai on liian lyhyt (vähintään 32 merkkiä)')
}
import personDetailsRouter from './routes/personDetailsRouter.js'
import { fetchEnglishFallback, localizeMovieTitles } from './services/tmdbLocalization.js'

const port = process.env.PORT || 3000
const app = express()

app.use(cors({
  origin: process.env.APP_ORIGIN || 'http://localhost:5173',
  credentials: true
}))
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

function issueCookie(res, user) {
  const token = jwt.sign({ sub: user.user_id }, process.env.JWT_SECRET, {
    expiresIn: '30m',
    algorithm: 'HS256',
    issuer: 'movie-demo',
    audience: 'movie-demo-web'
  })
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: 30 * 60 * 1000 })
}

async function requireAuth(req, res, next) {
  try {
    const token = req.cookies[cookieName]
    if (!token)
      return res.status(401).json({ error: 'Kirjautuminen vaaditaan' })

    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'movie-demo',
      audience: 'movie-demo-web'
    })

    const userResult = await pool.query(
      'SELECT user_id, nickname, email, avatar_url FROM users WHERE user_id = $1',
      [payload.sub]
    )
    const user = userResult.rows[0]

    if (!user) {
      return res.status(401).json({ error: 'Käyttäjää ei löydy' })
    }

    req.user = user
    next()
  } catch {
    return res.status(401).json({ error: 'Istunto ei ole voimassa' })
  }
}

app.use('/', testRouter)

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

app.post('/api/auth/register', async (req, res, next) => {
  try {
    if (!req.body)
      return res.status(400).json({ error: 'Pyynnön sisältö puuttuu' })

    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const nickname = typeof req.body.nickname === 'string' ? req.body.nickname.trim() : 'User'
    const password = req.body.password

    if (email.length > 101 || typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Anna kelvollinen sähköposti ja 8–128 merkin salasana' })
    }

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

app.post('/api/auth/login', async (req, res, next) => {
  try {
    if (!req.body) {
      return res.status(400).json({ error: 'Pyynnön sisältö puuttuu' })
    }
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const password = req.body.password

    if (!email) {
      return res.status(400).json({ error: 'Sähköposti on pakollinen' })
    }
    const userResult = await pool.query('SELECT * FROM users WHERE email = $1', [email])
    const user = userResult.rows[0]

    if (!user || typeof password !== 'string' || !await argon2.verify(user.password_hash, password)) {
      return res.status(401).json({ error: 'Virheellinen sähköposti tai salasana' })
    }

    issueCookie(res, user)
    res.json({ user: { id: user.user_id, nickname: user.nickname, email: user.email } })
  } catch (err) {
    next(err)
  }
})

app.get('/api/auth/me', requireAuth, (req, res) => 
  res.json({ user: req.user }))

app.patch('/api/auth/me', requireAuth, async (req, res, next) => {
  try {
    if (!req.body) {
      return res.status(400).json({ error: 'Pyynnön sisältö puuttuu' })
    }

    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const nickname = typeof req.body.nickname === 'string' ? req.body.nickname.trim() : ''
    const password = req.body.password
    const rawAvatar = req.body.avatar_url

    if (rawAvatar !== undefined && rawAvatar !== null && typeof rawAvatar !== 'string') {
      return res.status(400).json({ error: 'Anna kelvollinen kuvan osoite' })
    }

    const avatarUrl = typeof rawAvatar === 'string' ? rawAvatar.trim() : ''

    const isValidAvatarUrl =
      avatarUrl.startsWith('https://') ||
      avatarUrl.startsWith('http://') ||
      (avatarUrl.startsWith('/') && !avatarUrl.startsWith('//'))

    if (avatarUrl && (avatarUrl.length > 255 || !isValidAvatarUrl)) {
      return res.status(400).json({ error: 'Anna kelvollinen kuvan osoite' })
    }
    const nextAvatarUrl = rawAvatar === undefined ? req.user.avatar_url : (avatarUrl || null)
    if (!email || !email.includes('@') || email.length > 100) {
      return res.status(400).json({ error: 'Anna kelvollinen sähköposti' })
    }

    if (password !== undefined && password !== '' && (typeof password !== 'string' || password.length < 8 || password.length > 128)) {
      return res.status(400).json({ error: 'Anna kelvollinen sähköposti ja 8–128 merkin salasana' })
    }

    if (!nickname || nickname.length > 50) {
      return res.status(400).json({ error: 'Anna kelvollinen nimimerkki' })
    }

    const existingUser = await pool.query(
      'SELECT user_id FROM users WHERE email = $1 AND user_id <> $2',
      [email, req.user.user_id]
    )
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ error: 'Sähköposti on jo käytössä' })
    }

    let result;
    if (password) {
      const hash = await argon2.hash(password);
      result = await pool.query(
        'UPDATE users SET nickname = $1, email = $2, avatar_url = $3, password_hash = $4 WHERE user_id = $5 RETURNING user_id, nickname, email, avatar_url',
        [nickname, email, nextAvatarUrl, hash, req.user.user_id])
    } else {
      result = await pool.query('UPDATE users SET nickname = $1, email = $2, avatar_url = $3 WHERE user_id = $4 RETURNING user_id, nickname, email, avatar_url',
        [nickname, email, nextAvatarUrl, req.user.user_id])
    }
    if (result.rows.length === 0) { 
      return res.status(404).json({ error: 'Käyttäjää ei löydy' })
     }
    res.json({ user: result.rows[0] })



  } catch (err) {
    next(err)
  }
})

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie(cookieName, cookieOptions)
  res.json({ message: 'Kirjauduttu ulos' })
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
        // Keep lists visible with a cover fallback if TMDB is unavailable.
      }
    }))
  }

  return movies
}

app.get('/api/lists', requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT lists.list_id, lists.user_id, lists.group_id, lists.title,
              lists.description, lists.is_private, users.nickname,
              (SELECT COUNT(*)::integer FROM list_items WHERE list_id = lists.list_id) AS movie_count,
              ARRAY(
                SELECT movie_id FROM list_items WHERE list_id = lists.list_id
                ORDER BY added_at, movie_id LIMIT 3
              ) AS preview_movie_ids
       FROM custom_lists AS lists
       JOIN users ON users.user_id = lists.user_id
       WHERE lists.group_id IS NULL
         AND (lists.user_id = $1 OR lists.is_private = false)
       ORDER BY lists.list_id DESC`,
      [req.user.user_id]
    )
    const movieIds = [...new Set(result.rows.flatMap((list) => list.preview_movie_ids))]
    const movies = await fetchListMoviePreviews(movieIds)
    const lists = result.rows.map(({ preview_movie_ids, ...list }) => ({
      ...list,
      preview_movies: preview_movie_ids.map((id) => movies.get(id) || {
        movie_id: id, title: 'Elokuva', poster_path: null,
      }),
    }))

    res.json({
      ownLists: lists.filter((list) => list.user_id === req.user.user_id),
      communityLists: lists.filter((list) => list.user_id !== req.user.user_id),
    })
  } catch (err) {
    next(err)
  }
})

app.post('/api/lists', requireAuth, async (req, res, next) => {
  const { title, description = '', is_private = false, movieIds = [] } = req.body || {}
  const trimmedTitle = typeof title === 'string' ? title.trim() : ''

  if (!trimmedTitle || trimmedTitle.length > 150) {
    return res.status(400).json({ error: 'Listan nimen on oltava 1–150 merkkiä' })
  }
  if (typeof description !== 'string' || typeof is_private !== 'boolean') {
    return res.status(400).json({ error: 'Virheellinen kuvaus tai näkyvyys' })
  }
  if (!Array.isArray(movieIds) || movieIds.some((id) => !Number.isInteger(id) || id <= 0 || id > 2147483647)) {
    return res.status(400).json({ error: 'Anna kelvolliset elokuvien ID:t' })
  }

  try {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const result = await client.query(
        `INSERT INTO custom_lists (user_id, group_id, title, description, is_private)
         VALUES ($1, NULL, $2, $3, $4)
         RETURNING list_id, user_id, group_id, title, description, is_private`,
        [req.user.user_id, trimmedTitle, description.trim(), is_private]
      )
      const list = result.rows[0]
      const uniqueMovieIds = [...new Set(movieIds)]

      if (uniqueMovieIds.length > 0) {
        await client.query(
          `INSERT INTO list_items (list_id, movie_id)
           SELECT $1, movie_id FROM unnest($2::integer[]) AS movies(movie_id)`,
          [list.list_id, uniqueMovieIds]
        )
      }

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

app.post('/api/watchlist', requireAuth, async (req, res, next) => {
  try {
    if (!req.body)
      return res.status(400).json({ error: 'Pyynnön sisältö puuttuu' })

    const movieId = Number(req.body.movieId)
    if (!movieId)
      return res.status(400).json({ error: 'Elokuvan ID on pakollinen' })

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
  const lang = getTmdbLanguage(req.query.language)

  if (!token) {
    return res.status(503).json({
      error: { message: 'Elokuvapalvelun asetukset puuttuvat.' }
    })
  }

  try {
    const url = `https://api.themoviedb.org/3/movie/popular?language=${lang}&page=1`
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

app.get('/api/search', async (req, res, next) => {
  const token = process.env.TMDB_READ_TOKEN
  const searchQuery = req.query.query
  const lang = getTmdbLanguage(req.query.language)

  console.log("backend", searchQuery)

  if (!token) {
    return res.status(503).json({
      error: { message: 'Elokuvapalvelun asetukset puuttuvat.' }
    })
  }

  try {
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

app.get('/api/discover/movie', async (req, res, next) => {
  const token = process.env.TMDB_READ_TOKEN
  const selectedGenre = req.query?.with_genres
  const selectedYear = req.query?.primary_release_year
  const selectedSort = req.query?.sort_by
  const selectedPage = req.query?.page
  const lang = getTmdbLanguage(req.query?.language)

  console.log("backend", selectedGenre)

  if (!token) {
    return res.status(503).json({
      error: { message: 'Elokuvapalvelun asetukset puuttuvat.' }
    })
  }

  try {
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

app.use((req, res, next) => {
  const error = new Error('Not found')
  error.status = 404
  next(error)
})

app.use(errorHandler)

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`)
})