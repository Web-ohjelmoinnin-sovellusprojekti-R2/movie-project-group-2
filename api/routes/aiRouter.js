import { Router } from 'express'
import { z } from 'zod'
import { rateLimit } from 'express-rate-limit'
import jwt from 'jsonwebtoken'
import { pool } from '../models/db.js'


const router = Router()

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {error: 'Liikaa pyyntöjä, yritä hetken päästä uudelleen'},
});

async function getAuthenticatedUserId(req) {
  try {
    const token = req.cookies?.auth
    if (!token)
      return null

    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'movie-demo',
      audience: 'movie-demo-web'
    })

    if (!payload.jti) {
      return null
    }

    const revoked = await pool.query(
      'SELECT 1 FROM revoked_tokens where jti = $1',
      [payload.jti]
    )
    if (revoked.rowCount > 0) {
      return null
    }

    return payload.sub
  } catch {
    return null
  }
}

const historyItemSchema = z.object({
  role: z.enum(['user', 'model']),
  text: z.string().trim().min(1).max(600),
}).strict()

const aiRequestSchema = z.object({
  mode: z.enum(['scene', 'taste', 'mood']),
  message: z.string().trim().max(400).default(''),
  language: z.enum(['en', 'fi']).default('fi'),
  history: z.array(historyItemSchema).max(6).default([]),
}).strict().superRefine((data, ctx) => {
  if (data.mode !== 'taste' && data.message.length === 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['message'],
      message: 'Viesti ei voi olla tyhjä',
    })
  }
})

function buildSystemInstruction(language) {
    const responseLanguage = language === 'en' ? 'English' : 'Finnish'
      return `You are a friendly movie assistant for a movie web app.
      Return a single JSON object with:
      - "reply": a short friendly response (1-2 sentences)
      - "movies": an array of 3-4 real movies, each with:
        - "title": original or English movie title
        - "year": release year as a number
        - "reason": 1 short sentence explaining why this movie fits
      Rules:
      - Write "reply" and "reason" strictly in ${responseLanguage}.
      - Always use original or English titles in "title".
      - Only recommend real movies that actually exist.`
}

function buildUserPrompt(mode,message, tasteContext =''){
  if(mode === 'scene') {
    return `The user is trying to recall a forgotten movie from this description/scene: "${message}". Guess the 3 most likely movies and explain in "reason" which detail matches.`
  }
  if(mode === 'mood') {
    return `The user wants movie recommendations based on this mood or request: "${message}". Suggest 3-4 matching movies.`
  }
  if(mode === 'taste') {
    if (mode === 'taste') {
  return `Here are the user's recent movie ratings:\n${tasteContext}\nRecommend 3-4 new movies that match this taste. Do not recommend any movies already listed above. Extra request: "${message || 'none'}".`
}
  }
}
//получает айди фильма и узнает у тмбд какой именно фильм
async function fetchMovieTitleFromTmdb(movieId, tmdbToken){
  if(!tmdbToken){
    return null
  }
  try{
    const fetchMovie = await fetch(`https://api.themoviedb.org/3/movie/${movieId}?language=en-US`,{
      headers: { Authorization: `Bearer ${tmdbToken}`, Accept: 'application/json'}, signal: AbortSignal.timeout(4000),
    })
    if(!fetchMovie.ok){
      return null
    }
    const data = await fetchMovie.json()
    return {
      title: data.title || data.original_title || null,
      release_year: typeof data.release_date === 'string' && data.release_date.length >= 4 ? Number(data.release_date.slice(0,4)) : null
    }
  }catch{
    return null
  }
}
//ищет фильм по ответу гемини в базе тмдб
async function searchTmdbMovie(movie, tmdbLang, tmdbToken){
  if(!tmdbToken){
    return null
  }
  try{
    const baseUrl = `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(movie.title)}&language=${tmdbLang}`
    let url = baseUrl
    if (movie.year) {
      url = `${baseUrl}&primary_release_year=${movie.year}`
    }
    const options = { headers: { Authorization: `Bearer ${tmdbToken}`, Accept: 'application/json'}, signal: AbortSignal.timeout(4000),}
    const fetchSearch = await fetch(url, options)
    if (!fetchSearch.ok){
      return null
    }
    const data = await fetchSearch.json()
    let match = data.results?.[0]
    if(!match && movie.year){
      const fetchSearchConfirm = await fetch(baseUrl, {
        headers: { Authorization: `Bearer ${tmdbToken}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(4000),
      })
      if(fetchSearchConfirm.ok){
        const fallData = await fetchSearchConfirm.json()
        match = fallData.results?.[0]
      }
    }
    if(!match){
      return null
    }
    return {
      id: match.id,
      title: match.title || movie.title,
      poster_path: match.poster_path || null,
      release_date: match.release_date || '',
      vote_average: match.vote_average ?? null,
      reason: movie.reason,
    }
  } catch {
    return null
  }
}

router.post('/assistant', apiLimiter, async (req,res, next) => {
    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
        return res.status(503).json({ error: { message: 'AI-palvelun avain puuttuu'}})
    }

    const parsedBody = aiRequestSchema.safeParse(req.body)
        if (!parsedBody.success) {
        return res.status(400).json({ error: { message: 'Virheellinen syöte' } })
    }
    const { mode, message, language, history } = parsedBody.data

    try {
      let tasteContext = ''

      if (mode === 'taste') {
        const userId = await getAuthenticatedUserId(req)
        if (!userId) {
          return res.status(401).json({ error: { message: 'Kirjaudu sisään käyttääksesi tätä toimintoa' } })
        }

      const logsResult = await pool.query(
        `SELECT movie_logs.movie_id, movie_logs.rating, movie_logs.is_rewatch,
        movie_cache.title, movie_cache.release_year FROM movie_logs
        LEFT JOIN movie_cache ON movie_cache.movie_id = movie_logs.movie_id
        WHERE movie_logs.user_id = $1
        ORDER BY movie_logs.created_at DESC
        LIMIT 15`,[userId])

      if (logsResult.rows.length === 0) {
        return res.json({
          reply: language === 'en'
            ? 'You do not have any movie ratings yet. Rate a few movies first, and I will recommend films based on your taste!'
            : 'Sinulla ei ole vielä elokuva-arvioita. Arvostele ensin muutama elokuva, niin suosittelen makusi mukaan!',
          movies: [],
        })
      }

    const logs = await Promise.all(
      logsResult.rows.map(async (row) => {
      if(row.title){
        return row
      }
      else{
        const tmdb = await fetchMovieTitleFromTmdb(row.movie_id, process.env.TMDB_READ_TOKEN)
      if (tmdb && tmdb.title) {
        row.title = tmdb.title
        row.release_year = tmdb.release_year
      } else {
        row.title = 'Movie #' + row.movie_id
      }
      return row
      }
      })
    )

    const lines = []
    for (const row of logs){
      let line = '- ' + row.title + ' — ' + row.rating + '/5'
      if (row.release_year) {
        line = `${line} (${row.release_year})`
      }
      if (row.is_rewatch) {
        line = `${line}, rewatch`
      }
      lines.push(line)
    }
    tasteContext = lines.join('\n')
  }

    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
                systemInstruction: {
          parts: [{ text: buildSystemInstruction(language) }],
        },
        contents: [
          ...history.map((item) => ({
            role: item.role,
            parts: [{ text: item.text }],
          })),
          {
            role: 'user',
            parts: [{ text: buildUserPrompt(mode, message, tasteContext) }],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
        },
        }),
        signal: AbortSignal.timeout(25000),
      }
    )
    if (!response.ok) {
        return res.status(502).json({ error: { message: 'AI-palvelu ei vastannut'}})
    }

    const data = await response.json()
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}'
    const parsed = JSON.parse(rawText)
    const reply = typeof parsed?.reply === 'string' ? parsed.reply.trim() : ''
    const rawMovies = Array.isArray(parsed?.movies) ? parsed.movies: []
    const movies = rawMovies.filter((m) => m && typeof m.title === 'string' && m.title.trim().length > 0).slice(0, 4).map((m) => {
      const yearNum = Number(m.year)
      return {
        title: m.title.trim(),
        year: Number.isInteger(yearNum) ? yearNum : null,
        reason: typeof m.reason === 'string' ? m.reason.trim() : '',
      }
    })

    const tmdbLang = language === 'en' ? 'en-US' : 'fi-FI'
    const foundMovies = await Promise.all(movies.map((m) => searchTmdbMovie(m,tmdbLang, process.env.TMDB_READ_TOKEN)))
    const finalMovies = []
    const seenIds = new Set()
    for (const item of foundMovies){
      if (item && !seenIds.has(item.id)){
        seenIds.add(item.id)
        finalMovies.push(item)
      }
    }

    res.json({reply,movies: finalMovies})
    }catch (err) {
        if(err.name === 'TimeoutError'){
          return res.status(504).json({error : { message: 'AI-palvelu ei vastannut ajoissa.'}})
        }
        if(err instanceof SyntaxError){
          return res.status(502).json({ error: { message: 'AI-palvelun vastaus oli virheellinen' } })
        }
        next(err)
    }
})

export default router
