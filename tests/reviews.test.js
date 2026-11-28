import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, test } from 'node:test'
import { startTestApi } from './helpers/testApi.js'

describe('movie review API', () => {
  let api
  let author
  const movieId = 42
  const review = {
    id: String(movieId), rating: 4, review: 'Worth watching twice.', privateReview: false, rewatch: false,
  }

  before(async () => {
    api = await startTestApi({ tmdbToken: 'test-token' })
    author = await api.signIn('critic')
  })
  beforeEach(() => api.database.exec('DELETE FROM movie_logs'))
  after(() => api?.close())

  function submit(body, cookie) {
    return api.request('/api/review', { method: 'POST', body, cookie })
  }

  async function readReviews(cookie, id = movieId) {
    const response = await api.request(`/api/${id}/reviews`, { cookie })
    assert.equal(response.status, 200)
    return response.data
  }

  test('a public four-star review retains its movie, author, text, rating and timestamp', async () => {
    const response = await submit(review, author.cookie)
    assert.equal(response.status, 201)
    const rows = await readReviews()
    assert.equal(rows.length, 1)
    const [saved] = rows
    assert.equal(saved.movie_id, movieId)
    assert.equal(saved.review_text, review.review)
    assert.equal(Number(saved.rating), review.rating)
    assert.ok(Number.isFinite(Date.parse(saved.created_at)), 'expected a timestamp')
    assert.equal(saved.user_id, author.id)
    assert.deepEqual(await readReviews(undefined, movieId + 1), [])
  })

  test('accepts and stores a 500-character public review', async () => {
    const text = 'x'.repeat(500)
    assert.equal((await submit({ ...review, review: text }, author.cookie)).status, 201)
    assert.deepEqual((await readReviews()).map(row => row.review_text), [text])
  })

  test('returns 400 for 501 characters and stores no review', async () => {
    const response = await submit({ ...review, review: 'x'.repeat(501) }, author.cookie)
    assert.equal(response.status, 400)
    assert.deepEqual((await api.database.query('SELECT log_id FROM movie_logs')).rows, [])
  })

  for (const rating of [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]) {
    test(`saves and returns a rating of ${rating} stars exactly`, async () => {
      assert.equal((await submit({ ...review, rating }, author.cookie)).status, 201)
      assert.deepEqual((await readReviews()).map(row => Number(row.rating)), [rating])
    })
  }

  test('requires a signed-in author to create a review', async () => {
    assert.equal((await submit(review)).status, 401)
    assert.deepEqual((await api.database.query('SELECT log_id FROM movie_logs')).rows, [])
  })

  test('saves visibility and rewatch independently and lists only the public review', async () => {
    assert.equal((await submit({ ...review, rewatch: true }, author.cookie)).status, 201)
    const privateReview = { ...review, privateReview: true, review: 'My private notes.' }
    assert.equal((await submit(privateReview, author.cookie)).status, 201)
    const { rows } = await api.database.query(
      'SELECT review_text, is_private, is_rewatch FROM movie_logs WHERE movie_id = $1 ORDER BY log_id',
      [movieId],
    )
    assert.deepEqual(rows, [
      { review_text: review.review, is_private: false, is_rewatch: true },
      { review_text: privateReview.review, is_private: true, is_rewatch: false },
    ])
    assert.deepEqual((await readReviews()).map(row => row.review_text), [review.review])
  })

  test('the homepage feed returns the six newest public reviews across movies', async t => {
    t.mock.method(globalThis, 'fetch', () => new Response(null, { status: 404 }))
    await api.database.query(
      `INSERT INTO movie_logs (user_id, movie_id, review_text, rating, is_private, created_at)
       VALUES ($1, 42, 'Newest', 4.5, false, '2026-11-28'),
              ($1, 43, 'Tied for newest', 4, false, '2026-11-28'),
              ($1, 44, 'Private', 4, true, '2026-11-29'),
              ($1, 45, 'Unknown visibility', 4, null, '2026-11-29'),
              ($1, 46, '', null, false, '2026-11-29'),
              ($1, 47, '', 4, false, '2026-11-27'),
              ($1, 48, 'Fourth', 4, false, '2026-11-26'),
              ($1, 49, 'Fifth', 4, false, '2026-11-25'),
              ($1, 50, 'Sixth', 4, false, '2026-11-24'),
              ($1, 51, 'Seventh', 4, false, '2026-11-23')`,
      [author.id],
    )

    const response = await api.request('/api/reviews/recent')
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(response.data.map(({ movie_id }) => movie_id), [43, 42, 47, 48, 49, 50])
    assert.equal(response.data[0].movie, null)
    assert.equal(response.data[1].review_text, 'Newest')
    assert.equal(response.data[1].nickname, 'critic')
    assert.equal(Number(response.data[1].rating), 4.5)
  })

  test('the homepage feed localizes titles in Finnish and English without mixing cached results', async t => {
    await api.database.query(
      `INSERT INTO movie_logs (user_id, movie_id, review_text, rating, is_private)
       VALUES ($1, 42, 'Finnish translation available', 4, false),
              ($1, 43, 'English fallback needed', 4, false)`,
      [author.id],
    )
    const upstream = t.mock.method(globalThis, 'fetch', input => {
      const url = new URL(input)
      const id = Number(url.pathname.split('/').at(-1))
      const finnish = url.searchParams.get('language') === 'fi-FI'
      const titles = id === 42
        ? { original: 'Finding Nemo', english: 'Finding Nemo', finnish: 'Nemoa etsimässä' }
        : { original: 'Original title', english: 'Localized English title' }
      return Response.json({
        id,
        title: finnish ? titles.original : titles.english,
        original_title: titles.original,
        original_language: 'en',
        poster_path: '/film.jpg',
        translations: { translations: titles.finnish ? [{ iso_639_1: 'fi', data: { title: titles.finnish } }] : [] },
      })
    })

    const path = '/api/reviews/recent'
    const finnish = await api.request(path + '?language=fi-FI')
    assert.equal(finnish.status, 200)
    assert.deepEqual(finnish.data.map(({ movie }) => movie.title), ['Localized English title', 'Nemoa etsimässä'])
    assert.equal(finnish.data[1].movie.poster_path, '/film.jpg')

    const english = await api.request(path + '?language=en-US')
    assert.equal(english.status, 200)
    assert.deepEqual(english.data.map(({ movie }) => movie.title), ['Localized English title', 'Finding Nemo'])

    const calls = upstream.mock.callCount()
    const cached = await api.request(path + '?language=fi-FI')
    assert.deepEqual(cached.data, finnish.data)
    assert.equal(upstream.mock.callCount(), calls)
  })

  test.todo('FR-07: share a review with a selected group once the review form and API support a group audience')
})
