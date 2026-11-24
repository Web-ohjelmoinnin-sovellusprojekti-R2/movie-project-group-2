import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { devNull } from 'node:os'
import { after, before, beforeEach, describe, mock, test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { createPgConfig } from '@electric-sql/pglite/node-postgres'
import pg from 'pg'
import { pool } from '../api/models/db.js'

describe('movie lists API', () => {
  const testEnv = {
    APP_ORIGIN: 'http://localhost:5173',
    DOTENV_CONFIG_PATH: devNull,
    JWT_SECRET: 'movie-list-integration-test-secret',
    NODE_ENV: 'test',
    TMDB_READ_TOKEN: '',
  }
  const originalEnv = Object.keys(testEnv).map(key => [key, process.env[key]])
  const fetchTestApi = globalThis.fetch
  let database
  let testPool
  let server
  let baseUrl
  let ownerCookie
  let otherUserCookie

  before(async () => {
    Object.assign(process.env, testEnv)
    database = new PGlite()
    const schema = await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8')
    await database.exec(schema)

    testPool = new pg.Pool(createPgConfig(database))
    mock.method(pool, 'query', testPool.query.bind(testPool))
    mock.method(pool, 'connect', testPool.connect.bind(testPool))

    const { app } = await import('../api/index.js')
    server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    baseUrl = `http://127.0.0.1:${server.address().port}`
    ownerCookie = await signIn('owner')
    otherUserCookie = await signIn('viewer')
  })

  beforeEach(async () => {
    await database.exec('DELETE FROM custom_lists; DELETE FROM movie_cache;')
  })

  after(async () => {
    try {
      if (server?.listening) await server[Symbol.asyncDispose]()
      await testPool?.end()
      await database?.close()
    } finally {
      mock.restoreAll()
      for (const [key, value] of originalEnv) {
        if (value === undefined) {
          delete process.env[key]
        } else {
          process.env[key] = value
        }
      }
    }
  })

  async function request(path, { method = 'GET', cookie, body } = {}) {
    const headers = { Origin: testEnv.APP_ORIGIN }
    if (cookie) headers.Cookie = cookie
    if (body) headers['Content-Type'] = 'application/json'

    const response = await fetchTestApi(`${baseUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(5000),
    })
    return {
      status: response.status,
      headers: response.headers,
      data: await response.json(),
    }
  }

  async function signIn(nickname) {
    const credentials = { email: `${nickname}@example.test`, password: 'test-password' }
    const registration = await request('/api/auth/register', {
      method: 'POST',
      body: { nickname, ...credentials },
    })
    assert.equal(registration.status, 201, JSON.stringify(registration.data))

    const login = await request('/api/auth/login', { method: 'POST', body: credentials })
    assert.equal(login.status, 200, JSON.stringify(login.data))
    const cookie = login.headers.get('set-cookie')
    assert.ok(cookie)
    return cookie.split(';')[0]
  }

  async function createList(body, cookie = ownerCookie) {
    const response = await request('/api/lists', { method: 'POST', cookie, body })
    assert.equal(response.status, 201, JSON.stringify(response.data))
    return response.data.list.list_id
  }

  test('creates a list and saves each selected movie once', async () => {
    const listId = await createList({ title: '  Film night  ', movieIds: [42, 42] })

    const { status, data } = await request(`/api/lists/${listId}`, { cookie: ownerCookie })

    assert.equal(status, 200)
    assert.equal(data.list.title, 'Film night')
    assert.deepEqual(data.list.movies.map(movie => movie.movie_id), [42])
  })

  test('lets the owner edit the list and replace its movies', async () => {
    const listId = await createList({ title: 'Old title', movieIds: [42] })
    const path = `/api/lists/${listId}`

    const update = await request(path, {
      method: 'PUT',
      cookie: ownerCookie,
      body: { title: 'New title', is_private: true, movieIds: [43] },
    })
    assert.equal(update.status, 200, JSON.stringify(update.data))

    const { status, data } = await request(path, { cookie: ownerCookie })
    assert.equal(status, 200)
    assert.equal(data.list.title, 'New title')
    assert.equal(data.list.is_private, true)
    assert.deepEqual(data.list.movies.map(movie => movie.movie_id), [43])
  })

  test('rejects a blank list title', async () => {
    const { status, data } = await request('/api/lists', {
      method: 'POST',
      cookie: ownerCookie,
      body: { title: '   ' },
    })

    assert.equal(status, 400)
    assert.match(data.error, /Listan nimen/)
  })

  test('lets another signed-in user open public lists and returns 404 for private lists', async () => {
    const publicListId = await createList({ title: 'Public films' })
    const privateListId = await createList({ title: 'Private films', is_private: true })

    const publicList = await request(`/api/lists/${publicListId}`, { cookie: otherUserCookie })
    assert.equal(publicList.status, 200)
    assert.equal(publicList.data.list.title, 'Public films')
    assert.equal(publicList.data.list.is_owner, false)

    const privateList = await request(`/api/lists/${privateListId}`, { cookie: otherUserCookie })
    assert.equal(privateList.status, 404)
  })

  test('filters visible lists by movie and puts that movie first in the preview', async () => {
    const ownId = await createList({ title: 'My films', is_private: true, movieIds: [5, 6, 7, 42] })
    const publicId = await createList({ title: 'Public films', movieIds: [42] }, otherUserCookie)
    await createList({ title: 'Private films', is_private: true, movieIds: [42] }, otherUserCookie)
    await createList({ title: 'Other films', movieIds: [7] })

    const { status, data } = await request('/api/lists?movieId=42', { cookie: ownerCookie })

    assert.equal(status, 200, JSON.stringify(data))
    assert.deepEqual(data.ownLists.map(list => list.list_id), [ownId])
    assert.deepEqual(data.communityLists.map(list => list.list_id), [publicId])
    assert.equal(data.ownLists[0].movie_count, 4)
    assert.deepEqual(data.ownLists[0].preview_movies.map(movie => movie.movie_id), [42, 5, 6])
  })

  test('lets the owner delete a list', async () => {
    const listId = await createList({ title: 'Film night', movieIds: [42] })
    const path = `/api/lists/${listId}`

    const deletion = await request(path, { method: 'DELETE', cookie: ownerCookie })
    assert.equal(deletion.status, 200, JSON.stringify(deletion.data))

    const list = await request(path, { cookie: ownerCookie })
    assert.equal(list.status, 404)
  })

  test('prevents another user from editing or deleting a public list', async () => {
    const listId = await createList({ title: 'Film night' })
    const path = `/api/lists/${listId}`

    const update = await request(path, {
      method: 'PUT',
      cookie: otherUserCookie,
      body: { title: 'Different title' },
    })
    assert.equal(update.status, 404)
    const deletion = await request(path, { method: 'DELETE', cookie: otherUserCookie })
    assert.equal(deletion.status, 404)

    const list = await request(path, { cookie: ownerCookie })
    assert.equal(list.status, 200)
    assert.equal(list.data.list.title, 'Film night')
  })

  test('returns a TMDB title or a fallback title for movies in the list', async (t) => {
    process.env.TMDB_READ_TOKEN = 'test-token'
    t.after(() => {
      process.env.TMDB_READ_TOKEN = testEnv.TMDB_READ_TOKEN
    })
    t.mock.method(globalThis, 'fetch', async (url) => {
      if (new URL(url).pathname === '/3/movie/42') return Response.json({ title: 'Matka' })
      return new Response(null, { status: 404 })
    })
    const listId = await createList({ title: 'Film night', movieIds: [42, 43] })

    const { status, data } = await request(`/api/lists/${listId}`, { cookie: ownerCookie })

    assert.equal(status, 200)
    assert.deepEqual(data.list.movies.map(movie => movie.title), ['Matka', 'Elokuva'])
  })

  test('uses the cached movie title for a list preview', async () => {
    await database.query('INSERT INTO movie_cache (movie_id, title) VALUES ($1, $2)', [42, 'Matka'])
    await createList({ title: 'Film night', movieIds: [42] })

    const { status, data } = await request('/api/lists', { cookie: ownerCookie })

    assert.equal(status, 200, JSON.stringify(data))
    assert.equal(data.ownLists[0].preview_movies[0].title, 'Matka')
  })

  test('adds a movie once to the default watchlist and shows it among the user’s lists', async () => {
    const options = { method: 'POST', cookie: ownerCookie, body: { movieId: 42 } }
    assert.equal((await request('/api/watchlist', options)).status, 201)
    assert.equal((await request('/api/watchlist', options)).status, 201)

    const watchlist = await request('/api/watchlist', { cookie: ownerCookie })
    assert.equal(watchlist.status, 200)
    assert.deepEqual(watchlist.data.map(movie => movie.movie_id), [42])

    const lists = await request('/api/lists', { cookie: ownerCookie })
    assert.equal(lists.status, 200, JSON.stringify(lists.data))
    assert.deepEqual(lists.data.ownLists.map(list => [list.title, list.movie_count]), [['Wishlist', 1]])
    assert.equal(lists.data.ownLists[0].preview_movies[0].movie_id, 42)
  })

  test('returns watchlist movies for the signed-in user', async () => {
    const added = await request('/api/watchlist', {
      method: 'POST',
      cookie: ownerCookie,
      body: { movieId: 42 },
    })
    assert.equal(added.status, 201)

    const otherWatchlist = await request('/api/watchlist', { cookie: otherUserCookie })
    assert.equal(otherWatchlist.status, 200)
    assert.deepEqual(otherWatchlist.data, [])
  })

  test('rejects adding to the watchlist without a movie ID', async () => {
    const response = await request('/api/watchlist', { method: 'POST', cookie: ownerCookie, body: {} })

    assert.equal(response.status, 400)
    assert.match(response.data.error, /Elokuvan ID/)
  })

  test('requires a sign-in for lists and watchlists', async () => {
    assert.equal((await request('/api/lists')).status, 401)
    assert.equal((await request('/api/watchlist')).status, 401)
  })
})
