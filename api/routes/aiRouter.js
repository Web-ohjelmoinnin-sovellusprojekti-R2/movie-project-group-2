import { Router } from 'express'
import { z } from 'zod'
import { rateLimit } from 'express-rate-limit'


const router = Router()

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {error: 'Liikaa pyyntöjä, yritä hetken päästä uudelleen'},
});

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

function buildUserPrompt(mode,message){
  if(mode === 'scene') {
    return `The user is trying to recall a forgotten movie from this description/scene: "${message}". Guess the 3 most likely movies and explain in "reason" which detail matches.`
  }
  if(mode === 'mood') {
    return `The user wants movie recommendations based on this mood or request: "${message}". Suggest 3-4 matching movies.`
  }
  if(mode === 'taste') {
    return `Recommend 3-4 great movies for the user. Extra request: "${message || 'surprise me'}".`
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
            parts: [{ text: buildUserPrompt(mode, message) }],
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

    res.json({reply,movies})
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
