import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { startTestApi } from './helpers/testApi.js'

describe('TMDB detail endpoints', () => {
  let api
  before(async () => { api = await startTestApi({ tmdbToken: 'test-token' }) })
  after(() => api?.close())

  test('keeps the English movie title when English is selected', async t => {
    t.mock.method(globalThis, 'fetch', () => Response.json({
      id: 42,
      title: 'Finding Nemo',
      translations: { translations: [{ iso_639_1: 'fi', data: { title: 'Nemoa etsimässä' } }] },
    }))
    const response = await api.request('/api/movies/42?language=en-US')
    assert.equal(response.status, 200)
    assert.equal(response.data.title, 'Finding Nemo')
  })

  for (const [route, tmdbType, field] of [
    ['movies', 'movie', 'overview'],
    ['people', 'person', 'biography'],
  ]) {
    describe(route, () => {
      const path = `/api/${route}/42`

      test('rejects an invalid ID before contacting TMDB', async t => {
        const upstream = t.mock.method(globalThis, 'fetch', () => Response.json({}))
        const response = await api.request(`/api/${route}/invalid`)
        assert.equal(response.status, 400)
        assert.equal(upstream.mock.callCount(), 0)
      })

      test('returns 404 for a missing TMDB record', async t => {
        const upstream = t.mock.method(globalThis, 'fetch', () => new Response(null, { status: 404 }))
        const response = await api.request(path + '?language=en-US')
        assert.equal(upstream.mock.callCount(), 1)
        assert.equal(new URL(upstream.mock.calls[0].arguments[0]).pathname, `/3/${tmdbType}/42`)
        assert.equal(response.status, 404)
        assert.ok(response.data.error.message)
      })

      test('returns 504 when TMDB times out', async t => {
        t.mock.method(globalThis, 'fetch', async () => { throw new DOMException('Timed out', 'TimeoutError') })
        const response = await api.request(path + '?language=en-US')
        assert.equal(response.status, 504)
        assert.ok(response.data.error.message)
      })

      test(`uses the English ${field} when the Finnish one is empty`, async t => {
        const languages = []
        t.mock.method(globalThis, 'fetch', input => {
          const url = new URL(input)
          assert.equal(url.pathname, `/3/${tmdbType}/42`)
          const language = url.searchParams.get('language')
          languages.push(language)
          return Response.json({ id: 42, [field]: language === 'en-US' ? 'English text' : '' })
        })
        const response = await api.request(path + '?language=fi-FI')
        assert.equal(response.status, 200)
        assert.deepEqual(languages.sort(), ['en-US', 'fi-FI'])
        assert.equal(response.data[field], 'English text')
      })
    })
  }
})
