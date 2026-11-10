import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import errorHandler from './middleware/errorHandler.js'
import testRouter from './routes/testRouter.js'
import Database from 'better-sqlite3'
import jwt from 'jsonwebtoken'
import cookieParser from 'cookie-parser'
import {randomUUID} from 'node:crypto'

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET puuttuu tai on liian lyhyt (vähintään 32 merkkiä)');
}

const port = process.env.PORT || 3000

const app = express()
const db = new Database('auth-demo.sqlite') 
/*db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS watchlist (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    movie_title TEXT NOT NULL
  );`);*/

app.use(express.json({limit: '16kb'}));
app.use(cookieParser());
const cookieName = 'auth';
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
}

function issueCookie(res, user) {

  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, {
    expiresIn: '30m', algorithm: 'HS256', issuer: 'movie-demo', audience: 'movie-demo-web'
  });
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: 30 * 60 * 1000 });
}

function requireAuth(req, res, next) {
  try {
    const token = req.cookies[cookieName];

    if (!token) 
      return res.status(401).json({ error: 'Kirjautuminen vaaditaan' });
    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'], issuer: 'movie-demo', audience: 'movie-demo-web'
    });

    const user = db.prepare('SELECT id, email FROM users WHERE id = ?').get(payload.sub);

    if (!user) 
      return res.status(401).json({ error: 'Käyttäjää ei löydy' });

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Istunto ei ole voimassa' });
  }
}

app.use((req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) 
    return next();
  const origin = req.get('origin');
  console.log('Origin:', origin);  

  if (origin && origin !== (process.env.APP_ORIGIN || 'http://127.0.0.1:5173')) 
    return res.status(403).json({ error: 'Virheellinen Origin' });
  
  if (!origin && process.env.NODE_ENV === 'production') 
    return res.status(403).json({ error: 'Origin puuttuu' });

  next();
});

app.post('/api/auth/register', async (req, res) => {

  if (!req.body) 
    return res.status(400).json({ error: 'Pyynnön sisältö puuttuu' });

  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = req.body.password;

  if (email.length > 254 || typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return res.status(400).json({ error: 'Anna kelvollinen sähköposti ja 8–128 merkin salasana' });
  }

  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email))
     return res.status(409).json({ error: 'Sähköposti on jo käytössä' });

  const hash = await argon2.hash(password);

  try {
    db.prepare('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)').run(randomUUID(), email, hash);

    res.status(201).json({ message: 'Käyttäjä luotu' });
  } catch (err) {
    if (err.code?.startsWith('SQLITE_CONSTRAINT')) 
      return res.status(409).json({ error: 'Sähköposti on jo käytössä' });

    throw err;
  }
});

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
      const error = new Error(`Elokuvien hakeminen epäonnistui (TMDB ${response.status}).`)
      error.status = 502
      throw error
    }

    const data = await response.json()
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
