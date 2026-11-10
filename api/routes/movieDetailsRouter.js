import { Router } from 'express'

const router = Router()

router.get('/:id', async (req, res, next) => {
  const { id } = req.params

  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
    return res.status(400).json({ error: { message: 'Virheellinen elokuvan ID.' } })
  }

  const token = process.env.TMDB_READ_TOKEN
  if (!token) {
    return res.status(503).json({ error: { message: 'Elokuvapalvelun asetukset puuttuvat.' } })
  }

  try {
    const response = await fetch(
      `https://api.themoviedb.org/3/movie/${id}?language=fi-FI&append_to_response=credits`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10000),
      }
    )

    if (!response.ok) {
      const error = new Error(response.status === 404
        ? 'Elokuvaa ei löytynyt.'
        : `Elokuvan hakeminen epäonnistui (TMDB ${response.status}).`)
      error.status = response.status === 404 ? 404 : 502
      throw error
    }

    res.json(await response.json())
  } catch (error) {
    if (error.name === 'TimeoutError') {
      const timeoutError = new Error('Elokuvan hakeminen kesti liian kauan. Yritä uudelleen.', { cause: error })
      timeoutError.status = 504
      return next(timeoutError)
    }
    next(error)
  }
})

export default router
