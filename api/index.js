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
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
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
      'SELECT user_id, nickname, email FROM users WHERE user_id = $1',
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

    if (email.length > 254 || typeof password !== 'string' || password.length < 8 || password.length > 128) {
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

app.get('/api/auth/me', requireAuth, (req, res) => res.json({ user: req.user }))

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie(cookieName, cookieOptions)
  res.json({ message: 'Kirjauduttu ulos' })
})

//
app.post('/api/review', async (req, res, next) => {
  try {
    if (!req.body)
      return res.status(400).json({ error: 'Pyynnön sisältö puuttuu' })

    const review = typeof req.body.review === 'string' ? req.body.review.trim() : ''
    const rating = Number(req.body.rating)|| 0
    const movieId = req.body.id;

    if (review.length > 500) {
      return res.status(400).json({ error: 'Liian pitkä arvostelu!' })
    }

    await pool.query(
      'INSERT INTO movie_logs (review_text, rating, movie_id) VALUES ($1, $2, $3)',
      [review, rating, movieId]
    )

    res.status(201).json({ message: 'Arvostelu luotu!' })
  } catch (err) {
    next(err)
  }
})


app.get('/api/:id/reviews', async (req, res, next) => {

  const movieId = req.params.id

  try {
    const result = await pool.query(
      'SELECT * FROM movie_logs WHERE movie_id = $1',
      [movieId]
    )
    res.json(result.rows)
  } catch (err) {
    next(err)
  }
})
// kesken 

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

app.get('/api/movies/popular', async (req, res, next) => {
  const token = process.env.TMDB_READ_TOKEN
  const page = req.query.page;

  if (!token) {
    return res.status(503).json({
      error: { message: 'Elokuvapalvelun asetukset puuttuvat.' }
    })
  }

  try {
    const url = `https://api.themoviedb.org/3/movie/popular?page=${encodeURIComponent(page)}&language=fi-FI`
    const [response, englishData] = await Promise.all([
      fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json'
        },
        signal: AbortSignal.timeout(10000)
      }),
      fetchEnglishFallback(url, token),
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

  console.log("backend", searchQuery)

  if (!token) {
    return res.status(503).json({
      error: { message: 'Elokuvapalvelun asetukset puuttuvat.' }
    })
  }

  try {
    const url = `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(searchQuery)}&language=fi-FI`
    const [response, englishData] = await Promise.all([
      fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json'
        },
        signal: AbortSignal.timeout(10000)
      }),
      fetchEnglishFallback(url, token),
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

  console.log("backend", selectedGenre)

  if (!token) {
    return res.status(503).json({
      error: { message: 'Elokuvapalvelun asetukset puuttuvat.' }
    })
  }

  try {
    const url = `https://api.themoviedb.org/3/discover/movie?with_genres=${encodeURIComponent(selectedGenre)}&primary_release_year=${encodeURIComponent(selectedYear)}&sort_by=${encodeURIComponent(selectedSort)}&page=${encodeURIComponent(selectedPage)}&language=fi-FI`
    const [response, englishData] = await Promise.all([
      fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json'
        },
        signal: AbortSignal.timeout(10000)
      }),
      fetchEnglishFallback(url, token),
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
  const token = process.env.TMDB_READ_TOKEN
  const selectedId = req.params.id

  console.log("backend", selectedId)

  if (!token) {
    return res.status(503).json({
      error: { message: 'Elokuvapalvelun asetukset puuttuvat.' }
    })
  }

  try {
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




app.use((req, res, next) => {
  const error = new Error('Not found')
  error.status = 404
  next(error)
})

app.use(errorHandler)

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`)
})