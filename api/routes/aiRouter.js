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
          contents: [
            {
              role: 'user',
              parts: [{ text: `Suggest 3 movies for: ${message}` }],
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

    res.json(parsed)
    }catch (err) {
        next(err)
    }
})

export default router
