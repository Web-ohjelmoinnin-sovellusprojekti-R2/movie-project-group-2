import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { devNull } from 'node:os'
import { mock } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { createPgConfig } from '@electric-sql/pglite/node-postgres'
import pg from 'pg'
import { pool } from '../../api/models/db.js'

export async function startTestApi({ origin = 'http://localhost:5173', tmdbToken = '' } = {}) {
  const env = {
    APP_ORIGIN: origin,
    DOTENV_CONFIG_PATH: devNull,
    JWT_SECRET: 'movie-project-integration-test-secret',
    NODE_ENV: 'test',
    TMDB_READ_TOKEN: tmdbToken,
  }
  const originalEnv = Object.keys(env).map(key => [key, process.env[key]])
  const localFetch = globalThis.fetch
  const database = new PGlite()
  const testPool = new pg.Pool(createPgConfig(database))
  const mocks = []
  let server
  let baseUrl

  async function close() {
    try {
      if (server?.listening) await server[Symbol.asyncDispose]()
      await testPool.end()
      await database.close()
    } finally {
      for (const method of mocks) method.mock.restore()
      for (const [key, value] of originalEnv) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
    }
  }

  try {
    Object.assign(process.env, env)
    await database.exec(await readFile(new URL('../../database/schema.sql', import.meta.url), 'utf8'))
    mocks.push(mock.method(pool, 'query', testPool.query.bind(testPool)))
    mocks.push(mock.method(pool, 'connect', testPool.connect.bind(testPool)))
    const { app } = await import('../../api/index.js')
    server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    baseUrl = `http://127.0.0.1:${server.address().port}`
  } catch (error) {
    await close()
    throw error
  }

  async function request(path, { method = 'GET', cookie, body } = {}) {
    const headers = { Origin: origin }
    if (cookie) headers.Cookie = cookie
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    const response = await localFetch(baseUrl + path, {
      method, headers, body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
    })
    const data = response.status === 204 ? null : await response.json()
    return { status: response.status, headers: response.headers, data }
  }

  async function signIn(nickname) {
    const credentials = { email: `${nickname}@example.test`, password: 'test-password' }
    const registration = await request('/api/auth/register', {
      method: 'POST', body: { nickname, ...credentials },
    })
    assert.equal(registration.status, 201, JSON.stringify(registration.data))

    await testPool.query(
    'UPDATE users SET is_verified = true WHERE email = $1',
    [credentials.email]
  )
    const login = await request('/api/auth/login', { method: 'POST', body: credentials })
    assert.equal(login.status, 200, JSON.stringify(login.data))
    const cookie = login.headers.get('set-cookie')
    assert.ok(cookie)
    return { ...credentials, id: login.data.user.id, cookie: cookie.split(';')[0] }
  }

  return { baseUrl, database, request, signIn, close }
}
