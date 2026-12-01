import { Router } from 'express'
import { fetchEnglishFallback, localizeMovieTitles, localizePersonNames } from '../services/tmdbLocalization.js'

const router = Router()

function getTmdbLanguage(rawLang) {
  return rawLang === 'en-US' ? 'en-US' : 'fi-FI'
}

router.get('/:id', async (req, res, next) => {
  const { id } = req.params
  const lang = getTmdbLanguage(req.query.language)

  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
    return res.status(400).json({ error: { message: 'Virheellinen elokuvan ID.' } })
  }

  const token = process.env.TMDB_READ_TOKEN
  if (!token) {
    return res.status(503).json({ error: { message: 'Elokuvapalvelun asetukset puuttuvat.' } })
  }

  try {
    const url = `https://api.themoviedb.org/3/movie/${id}?language=${lang}&append_to_response=credits,translations`
    const [response, englishMovie] = await Promise.all([
      fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10000),
      }),
      lang !== 'en-US' ? fetchEnglishFallback(url, token) : Promise.resolve(null),
    ])

    if (!response.ok) {
      let error
      if (response.status === 404) {
        error = new Error('Elokuvaa ei löytynyt.')
        error.status = 404
      } else {
        error = new Error(`Elokuvan hakeminen epäonnistui (TMDB ${response.status}).`)
        error.status = 502
      }
      throw error
    }

    const movie = await response.json()

    if (!movie.overview && englishMovie?.overview) {
      movie.overview = englishMovie.overview
    }

    if (lang === 'fi-FI') localizeMovieTitles([movie], englishMovie ? [englishMovie] : [])
    localizePersonNames(
      [...(movie.credits?.cast || []), ...(movie.credits?.crew || [])],
      [...(englishMovie?.credits?.cast || []), ...(englishMovie?.credits?.crew || [])],
    )
    delete movie.translations

    res.json(movie)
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