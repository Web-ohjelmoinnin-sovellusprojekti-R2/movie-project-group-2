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
    api = await startTestApi()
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

  test.todo('FR-07: share a review with a selected group once the review form and API support a group audience')
})
