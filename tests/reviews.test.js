import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, test } from 'node:test'
import { startTestApi } from './helpers/testApi.js'
import { seedPrivateGroup } from './helpers/privateGroup.js'

describe('movie review API', () => {
  let api
  let author
  let member
  let outsider
  const movieId = 42
  const review = { id: movieId, rating: 4.5, review: 'Worth watching twice.' }

  before(async () => {
    api = await startTestApi()
    author = await api.signIn('critic')
    member = await api.signIn('member')
    outsider = await api.signIn('outsider')
  })
  beforeEach(() => api.database.exec('DELETE FROM movie_logs; DELETE FROM groups;'))
  after(() => api?.close())

  function submit(body, cookie) {
    return api.request('/api/review', { method: 'POST', body, cookie })
  }

  async function readReviews(cookie, id = movieId) {
    const response = await api.request(`/api/${id}/reviews`, { cookie })
    assert.equal(response.status, 200)
    return response.data
  }

  test('a public half-star review retains its movie, author, text, rating and timestamp', async () => {
    const response = await submit(review, author.cookie)
    assert.equal(response.status, 201)
    const rows = await readReviews()
    assert.equal(rows.length, 1)
    const [saved] = rows
    assert.equal(saved.movie_id, movieId)
    assert.equal(saved.review_text, review.review)
    assert.equal(Number(saved.rating), 4.5)
    assert.ok(Number.isFinite(Date.parse(saved.created_at)), 'expected a timestamp')
    assert.equal(saved.user_id, author.id)
    assert.deepEqual(await readReviews(undefined, movieId + 1), [])
  })

  test('accepts 500 characters and rejects 501 without saving a second review', async () => {
    const text = 'x'.repeat(500)
    assert.equal((await submit({ ...review, review: text }, author.cookie)).status, 201)
    assert.equal((await submit({ ...review, review: text + 'x' }, author.cookie)).status, 400)
    assert.deepEqual((await readReviews()).map(row => row.review_text), [text])
  })

  for (const rating of [1, 5]) {
    test(`accepts the valid rating boundary ${rating}`, async () => {
      assert.equal((await submit({ ...review, rating }, author.cookie)).status, 201)
      assert.deepEqual((await readReviews()).map(row => Number(row.rating)), [rating])
    })
  }

  for (const rating of [0.5, 5.5, 4.2]) {
    test(`rejects rating ${rating} without creating a review`, async () => {
      const response = await submit({ ...review, rating }, author.cookie)
      assert.equal(response.status, 400)
      assert.deepEqual(await readReviews(), [])
    })
  }

  test('requires a signed-in author to create a review', async () => {
    assert.equal((await submit(review)).status, 401)
    assert.deepEqual(await readReviews(), [])
  })

  test('a group-only review is visible to members and absent from public and outsider results', async () => {
    const groupId = await seedPrivateGroup(api.database, author, member)
    await seedPrivateGroup(api.database, outsider, author)
    const response = await submit({ ...review, is_private: true, group_id: groupId }, author.cookie)
    assert.equal(response.status, 201)
    const texts = rows => rows.map(row => row.review_text)
    const visible = {
      member: texts(await readReviews(member.cookie)),
      outsider: texts(await readReviews(outsider.cookie)),
      guest: texts(await readReviews()),
    }
    assert.deepEqual(visible, { member: [review.review], outsider: [], guest: [] })
  })
})
