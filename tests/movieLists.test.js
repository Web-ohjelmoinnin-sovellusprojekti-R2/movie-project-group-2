import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, test } from 'node:test'
import { startTestApi } from './helpers/testApi.js'

describe('movie lists API', () => {
  let api
  let database
  let request
  let ownerCookie
  let otherUserCookie

  before(async () => {
    api = await startTestApi()
    database = api.database
    request = api.request
    ownerCookie = (await api.signIn('owner')).cookie
    otherUserCookie = (await api.signIn('viewer')).cookie
  })

  beforeEach(async () => {
    await database.exec('DELETE FROM custom_lists; DELETE FROM movie_cache;')
  })

  after(() => api?.close())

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
      process.env.TMDB_READ_TOKEN = ''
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

  test('shows the six newest public custom lists to guests', async () => {
    await createList({ title: 'Old list' })
    const publicIds = []
    for (let index = 0; index < 6; index++) {
      publicIds.push(await createList({ title: 'Public films ' + index, movieIds: [42] }))
    }
    await createList({ title: 'Private films', is_private: true })
    await request('/api/watchlist', { method: 'POST', cookie: ownerCookie, body: { movieId: 42 } })
    await database.query(`INSERT INTO custom_lists (title, type, user_id)
      VALUES ('Group list', 'group_list', $1)`, [(await api.signIn('group-owner')).id])

    const { status, data } = await request('/api/lists/recent')
    assert.equal(status, 200, JSON.stringify(data))
    assert.deepEqual(data.map((list) => list.list_id), publicIds.reverse())
    assert.equal(data[0].nickname, 'owner')
    assert.equal(data[0].movie_count, 1)
    assert.deepEqual(data[0].preview_movies.map((movie) => movie.movie_id), [42])
  })

  test('lets guests browse and open public custom lists', async () => {
    const publicId = await createList({ title: 'Public films', movieIds: [42] })
    const privateId = await createList({ title: 'Private films', is_private: true, movieIds: [42] })
    await createList({ title: 'Another public list', movieIds: [43] })
    const watchlist = await request('/api/watchlist', {
      method: 'POST', cookie: ownerCookie, body: { movieId: 42 },
    })
    assert.equal(watchlist.status, 201)
    const { rows: [wishlist] } = await database.query("SELECT list_id FROM custom_lists WHERE type = 'wishlist'")

    const catalog = await request('/api/lists')
    assert.equal(catalog.status, 200)
    assert.equal(catalog.headers.get('cache-control'), 'no-store')
    assert.deepEqual(catalog.data.ownLists, [])
    assert.deepEqual(catalog.data.communityLists.map(list => list.title), ['Another public list', 'Public films'])

    const filtered = await request('/api/lists?movieId=42')
    assert.equal(filtered.status, 200)
    assert.deepEqual(filtered.data.communityLists.map(list => list.list_id), [publicId])

    const details = await request(`/api/lists/${publicId}`)
    assert.equal(details.status, 200)
    assert.equal(details.data.list.title, 'Public films')
    assert.equal(details.data.list.is_owner, false)
    assert.deepEqual(details.data.list.movies.map(movie => movie.movie_id), [42])
    assert.equal((await request(`/api/lists/${wishlist.list_id}`)).status, 404)

    const privatePath = `/api/lists/${privateId}`
    assert.equal((await request(privatePath)).status, 404)
    assert.equal((await request(privatePath, { cookie: 'auth=invalid' })).status, 404)
    const privateList = await request(privatePath, { cookie: ownerCookie })
    assert.equal(privateList.status, 200)
    assert.equal(privateList.data.list.is_owner, true)
  })

  test('requires a sign-in to change lists or access a watchlist', async () => {
    const listId = await createList({ title: 'Public films' })
    const path = `/api/lists/${listId}`
    const body = { title: 'Guest list' }

    assert.equal((await request('/api/lists', { method: 'POST', body })).status, 401)
    assert.equal((await request(path, { method: 'PUT', body })).status, 401)
    assert.equal((await request(path, { method: 'DELETE' })).status, 401)
    assert.equal((await request('/api/watchlist')).status, 401)
  })
})
