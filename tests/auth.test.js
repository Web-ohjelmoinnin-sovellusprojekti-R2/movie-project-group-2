import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { startTestApi } from './helpers/testApi.js'

describe('account and session API', () => {
  let api
  let account

  before(async () => {
    api = await startTestApi()
    account = await api.signIn('moviegoer')
  })
  after(() => api?.close())

  test('rejects a duplicate registration with different email capitalization', async () => {
    const response = await api.request('/api/auth/register', {
      method: 'POST',
      body: { email: account.email.toUpperCase(), nickname: 'Second', password: 'another-password' },
    })
    assert.equal(response.status, 409)
    const users = await api.database.query('SELECT user_id FROM users')
    assert.deepEqual(users.rows, [{ user_id: account.id }])
  })

  test('rejects a wrong password without issuing a session cookie', async () => {
    const response = await api.request('/api/auth/login', {
      method: 'POST', body: { email: account.email, password: 'wrong-password' },
    })
    assert.equal(response.status, 401)
    assert.equal(response.headers.get('set-cookie'), null)
  })

  test('a valid session stops granting access after its 30-minute lifetime', async t => {
    const me = () => api.request('/api/auth/me', { cookie: account.cookie })
    const signedIn = await me()
    assert.equal(signedIn.status, 200)
    assert.equal(signedIn.data.user.user_id, account.id)
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() })
    t.mock.timers.tick(31 * 60 * 1000)
    assert.equal((await me()).status, 401)
  })
})
