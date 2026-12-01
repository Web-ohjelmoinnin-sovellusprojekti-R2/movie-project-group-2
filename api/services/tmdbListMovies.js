import { setTimeout as delay } from 'node:timers/promises'
import { pool } from '../models/db.js'
import { fetchEnglishFallback, localizeMovieTitles } from './tmdbLocalization.js'

const localizedPreviews = new Map()
const localizedPreviewTtl = 60 * 60 * 1000
const localizedPreviewLimit = 100

function getRetryDelay(response) {
  const retryAfter = response.headers.get('retry-after')
  if (!retryAfter) return 500

  const seconds = Number(retryAfter)
  if (Number.isFinite(seconds)) return Math.max(500, seconds * 1000)

  const time = Date.parse(retryAfter)
  if (Number.isFinite(time)) return Math.max(500, time - Date.now())

  return 500
}

async function fetchMovie(movieId, token, language) {
  const url = `https://api.themoviedb.org/3/movie/${movieId}?language=${language ?? 'fi-FI'}`
  const localizeFinnish = language === 'fi-FI'
  const detailsUrl = localizeFinnish ? url + '&append_to_response=translations' : url
  const englishFallback = localizeFinnish ? fetchEnglishFallback(url, token) : null
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' }

  for (let attempt = 0; attempt < 2; attempt++) {
    let wait = 500
    try {
      const response = await fetch(detailsUrl, { headers, signal: AbortSignal.timeout(5000) })
      if (response.ok) {
        const movie = await response.json()
        if (localizeFinnish) {
          const englishMovie = await englishFallback
          localizeMovieTitles([movie], englishMovie ? [englishMovie] : [])
        }
        const title = movie.title?.trim() || movie.original_title?.trim()
        if (title) {
          return { movie_id: movieId, title, poster_path: movie.poster_path || null }
        }
      } else {
        await response.body?.cancel()
        if (response.status < 500 && response.status !== 408 && response.status !== 429) {
          return null
        }
        wait = getRetryDelay(response)
      }
    } catch {
      // A network error or timeout can recover on the next attempt.
    }

    if (wait > 2000) return null
    if (attempt === 0) await delay(wait)
  }

  return null
}

async function fetchMovieMetadata(movieIds, language) {
  const movies = new Map()
  const token = process.env.TMDB_READ_TOKEN
  if (!token) return movies

  const batchSize = 6
  for (let offset = 0; offset < movieIds.length; offset += batchSize) {
    const batch = movieIds.slice(offset, offset + batchSize)
    await Promise.all(batch.map(async (movieId) => {
      const movie = await fetchMovie(movieId, token, language)
      if (movie) movies.set(movieId, movie)
    }))
  }

  return movies
}

function withMovieFallbacks(movieIds, movies) {
  return new Map(movieIds.map((movieId) => [movieId, movies.get(movieId) ?? {
    movie_id: movieId,
    title: 'Elokuva',
    poster_path: null,
  }]))
}

export async function fetchListMovies(movieIds) {
  return withMovieFallbacks(movieIds, await fetchMovieMetadata(movieIds))
}

export async function loadLocalizedMoviePreviews(movieIds, language) {
  const movies = new Map()
  const idsToFetch = []
  const now = Date.now()

  for (const movieId of movieIds) {
    const cached = localizedPreviews.get(`${language}:${movieId}`)
    if (cached) movies.set(movieId, cached.movie)
    if (!cached || cached.expiresAt <= now) idsToFetch.push(movieId)
  }

  const fetched = await fetchMovieMetadata(idsToFetch, language)
  const expiresAt = Date.now() + localizedPreviewTtl
  for (const [movieId, movie] of fetched) {
    const key = `${language}:${movieId}`
    localizedPreviews.delete(key)
    localizedPreviews.set(key, { movie, expiresAt })
    movies.set(movieId, movie)
  }

  while (localizedPreviews.size > localizedPreviewLimit) {
    localizedPreviews.delete(localizedPreviews.keys().next().value)
  }

  return movies
}

export async function loadListMoviePreviews(movieIds) {
  if (movieIds.length === 0) return new Map()

  let cached
  try {
    cached = await pool.query(
      `SELECT movie_id, title, poster_path,
              cached_at > CURRENT_TIMESTAMP - INTERVAL '24 hours' AS is_fresh
       FROM movie_cache
       WHERE movie_id = ANY($1::integer[])`,
      [movieIds]
    )
  } catch (error) {
    console.warn('List movie cache read failed:', error.code || error.message)
    return fetchListMovies(movieIds)
  }

  const movies = new Map()
  const idsToFetch = new Set(movieIds)
  for (const { is_fresh, ...movie } of cached.rows) {
    movies.set(movie.movie_id, movie)
    if (is_fresh) idsToFetch.delete(movie.movie_id)
  }

  const fetched = await fetchMovieMetadata([...idsToFetch])
  for (const [id, movie] of fetched) {
    movies.set(id, movie)
  }

  const entries = [...fetched.values()].filter((movie) => (
    movie.title.length <= 255 && (movie.poster_path?.length ?? 0) <= 255
  ))
  if (entries.length > 0) {
    try {
      await pool.query(
        `INSERT INTO movie_cache (movie_id, title, poster_path)
         SELECT movie_id, title, poster_path
         FROM unnest($1::integer[], $2::text[], $3::text[]) AS movies(movie_id, title, poster_path)
         ORDER BY movie_id
         ON CONFLICT (movie_id) DO UPDATE
         SET title = EXCLUDED.title, poster_path = EXCLUDED.poster_path, cached_at = CURRENT_TIMESTAMP`,
        [
          entries.map((movie) => movie.movie_id),
          entries.map((movie) => movie.title),
          entries.map((movie) => movie.poster_path),
        ]
      )
    } catch (error) {
      console.warn('List movie cache write failed:', error.code || error.message)
    }
  }

  return withMovieFallbacks(movieIds, movies)
}
