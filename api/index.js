import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import errorHandler from './middleware/errorHandler.js'
import testRouter from './routes/testRouter.js'
import movieDetailsRouter from './routes/movieDetailsRouter.js'
import personDetailsRouter from './routes/personDetailsRouter.js'
import { fetchEnglishFallback, localizeMovieTitles } from './services/tmdbLocalization.js'

const port = process.env.PORT || 3000

const app = express()

app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: false }))

app.use('/', testRouter)

// Health check endpoint for database connectivity
app.get('/api/health', async (req, res) => {
  try {
    const { pool } = await import('./models/db.js')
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

app.get('/api/movies/popular', async (req, res, next) => {
  const token = process.env.TMDB_READ_TOKEN

  if (!token) {
    return res.status(503).json({
      error: { message: 'Elokuvapalvelun asetukset puuttuvat.' }
    })
  }

  try {
    const url = 'https://api.themoviedb.org/3/movie/popular?language=fi-FI&page=1'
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

  console.log("backend",searchQuery)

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

  console.log("backend",selectedGenre)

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

app.use((req, res, next) => {
  const error = new Error('Not found')
  error.status = 404
  next(error)
})

app.use(errorHandler)

app.listen(port, () => {  
  console.log(`Server is running on http://localhost:${port}`)
  console.log('Backend hot reload is working!')
})
