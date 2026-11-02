import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import errorHandler from './middleware/errorHandler.js'
import testRouter from './routes/testRouter.js'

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
      error: { message: 'TMDB_READ_TOKEN is missing' }
    })
  }

  try {
    const response = await fetch(
      'https://api.themoviedb.org/3/movie/popular?language=fi-FI&page=1',
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json'
        },
        signal: AbortSignal.timeout(10000)
      }
    )

    if (!response.ok) {
      const error = new Error(
        `TMDB request failed (${response.status})`
      )
      error.status = 502
      throw error
    }

    const data = await response.json()
    res.json(data.results)
  } catch (error) {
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