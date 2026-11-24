import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { pool } from '../api/models/db.js'
import { fetchListMovies, loadListMoviePreviews } from '../api/services/tmdbListMovies.js'

describe('movie list previews', () => {
  const originalToken = process.env.TMDB_READ_TOKEN

  before(() => {
    process.env.TMDB_READ_TOKEN = 'test-token'
  })

  after(() => {
    if (originalToken === undefined) {
      delete process.env.TMDB_READ_TOKEN
    } else {
      process.env.TMDB_READ_TOKEN = originalToken
    }
  })

  test('uses the title and poster returned by TMDB', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => Response.json({
      title: 'Matka',
      poster_path: '/matka.jpg',
    }))

    const movies = await fetchListMovies([42])

    assert.deepEqual(movies.get(42), {
      movie_id: 42,
      title: 'Matka',
      poster_path: '/matka.jpg',
    })
  })

  test('uses a placeholder when TMDB cannot find the movie', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }))

    const movies = await fetchListMovies([42])

    assert.deepEqual(movies.get(42), {
      movie_id: 42,
      title: 'Elokuva',
      poster_path: null,
    })
  })

  test('uses a fresh cached preview without calling TMDB', async (t) => {
    const preview = { movie_id: 42, title: 'Matka', poster_path: '/matka.jpg' }
    t.mock.method(pool, 'query', async () => ({
      rows: [{ ...preview, is_fresh: true }],
    }))
    const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }))

    const movies = await loadListMoviePreviews([42])

    assert.deepEqual(movies.get(42), preview)
    assert.equal(fetch.mock.callCount(), 0)
  })
})
