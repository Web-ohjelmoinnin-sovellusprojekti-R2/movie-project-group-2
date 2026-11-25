import { randomUUID } from 'node:crypto'
import { test as base, expect } from '@playwright/test'

export { expect }

export const test = base.extend({
  page: async ({ page, baseURL }, runTest) => {
    await page.route('**/*', route => {
      if (new URL(route.request().url()).origin === baseURL) return route.continue()
      return route.abort()
    })
    await runTest(page)
  },
  account: async ({ request }, runTest) => {
    const credentials = { email: `${randomUUID()}@example.test`, password: 'test-password' }
    const response = await request.post('/api/auth/register', {
      data: { nickname: 'Movie fan', ...credentials },
    })
    expect(response.status()).toBe(201)
    await runTest(credentials)
  },
})
