import { Router } from 'express'

const router = Router()

function getTmdbLanguage(rawLang) {
  return rawLang === 'en-US' ? 'en-US' : 'fi-FI'
}

router.get('/:id', async (req, res, next) => {
  const { id } = req.params
  const lang = getTmdbLanguage(req.query.language)

  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
    return res.status(400).json({ error: { message: 'Virheellinen henkilön ID.' } })
  }

  const token = process.env.TMDB_READ_TOKEN
  if (!token) {
    return res.status(503).json({ error: { message: 'Elokuvapalvelun asetukset puuttuvat.' } })
  }

  try {
    const response = await fetch(
      `https://api.themoviedb.org/3/person/${id}?language=${lang}&append_to_response=movie_credits`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10000),
      }
    )

    if (!response.ok) {
      let error
      if (response.status === 404) {
        error = new Error('Henkilöä ei löytynyt.')
        error.status = 404
      } else {
        error = new Error(`Henkilön hakeminen epäonnistui (TMDB ${response.status}).`)
        error.status = 502
      }
      throw error
    }

    const person = await response.json()

    if (!person.biography && lang !== 'en-US') {
      const englishResponse = await fetch(
        `https://api.themoviedb.org/3/person/${id}?language=en-US`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(10000),
        }
      )

      if (englishResponse.ok) {
        const englishPerson = await englishResponse.json()
        person.biography = englishPerson.biography
      }
    }

    res.json(person)
  } catch (error) {
    if (error.name === 'TimeoutError') {
      const timeoutError = new Error('Henkilön hakeminen kesti liian kauan. Yritä uudelleen.', { cause: error })
      timeoutError.status = 504
      return next(timeoutError)
    }
    next(error)
  }
})

export default router