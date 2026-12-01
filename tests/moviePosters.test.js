import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { pool } from '../api/models/db.js'
import { fetchListMovies, loadListMoviePreviews } from '../api/services/tmdbListMovies.js'
import ListPoster from '../src/pages/Lists/ListPoster.js'

describe('movie posters', () => {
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

  function renderListPoster(posterPath) {
    return renderToStaticMarkup(createElement(ListPoster, {
      posterPath,
      className: 'list-detail-poster',
      alt: 'Matka poster',
      fallback: createElement('div', { className: 'list-detail-poster-fallback' }, 'No poster'),
    }))
  }

  test('uses the poster path returned by TMDB to render the list image', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => Response.json({
      title: 'Matka',
      poster_path: '/matka.jpg',
    }))

    const movies = await fetchListMovies([42])
    const { poster_path: posterPath } = movies.get(42)

    assert.equal(posterPath, '/matka.jpg')
    const html = renderListPoster(posterPath)
    assert.match(html, /<img /)
    assert.ok(html.includes('src="https://image.tmdb.org/t/p/w185/matka.jpg"'))
    assert.ok(html.includes('alt="Matka poster"'))
  })

  test('renders a placeholder when a movie has no poster', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ title: 'Matka' }))

    const movies = await fetchListMovies([42])
    const { poster_path: posterPath } = movies.get(42)

    assert.equal(posterPath, null)
    const html = renderListPoster(posterPath)
    assert.match(html, /list-detail-poster-fallback.*No poster/)
    assert.doesNotMatch(html, /<img /)
  })

  test('returns a null poster path when TMDB cannot find the movie', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }))

    const movies = await fetchListMovies([42])

    assert.equal(movies.get(42).poster_path, null)
  })

  test('uses a fresh cached poster without calling TMDB', async (t) => {
    t.mock.method(pool, 'query', async () => ({
      rows: [{ movie_id: 42, title: 'Matka', poster_path: '/cached.jpg', is_fresh: true }],
    }))
    const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }))

    const movies = await loadListMoviePreviews([42])

    assert.equal(movies.get(42).poster_path, '/cached.jpg')
    assert.equal(fetch.mock.callCount(), 0)
  })

  test('refreshes an expired cached poster with the path from TMDB', async (t) => {
    const query = t.mock.method(pool, 'query', async () => ({
      rows: [{ movie_id: 42, title: 'Matka', poster_path: '/cached.jpg', is_fresh: false }],
    }))
    t.mock.method(globalThis, 'fetch', async () => Response.json({
      title: 'Matka',
      poster_path: '/updated.jpg',
    }))

    const movies = await loadListMoviePreviews([42])

    assert.equal(movies.get(42).poster_path, '/updated.jpg')
    assert.equal(query.mock.callCount(), 2)
    assert.deepEqual(query.mock.calls[1].arguments[1][2], ['/updated.jpg'])
  })

  test('keeps a cached poster when TMDB cannot refresh it', async (t) => {
    t.mock.method(pool, 'query', async () => ({
      rows: [{ movie_id: 42, title: 'Matka', poster_path: '/cached.jpg', is_fresh: false }],
    }))
    t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }))

    const movies = await loadListMoviePreviews([42])

    assert.equal(movies.get(42).poster_path, '/cached.jpg')
  })
})
