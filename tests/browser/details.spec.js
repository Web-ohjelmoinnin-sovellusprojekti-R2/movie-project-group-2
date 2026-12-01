import { test, expect } from './fixtures.js'

for (const [pagePath, apiPath] of [
  ['/movieownpage/42', '/api/movies/42'],
  ['/personownpage/42', '/api/people/42'],
]) {
  test(`${pagePath} replaces the loading status with the API error`, async ({ page }) => {
    const response = Promise.withResolvers()
    const message = 'The movie service timed out.'
    await page.route(`**${apiPath}?**`, async route => {
      await response.promise
      await route.fulfill({ status: 504, json: { error: { message } } })
    })
    try {
      await page.goto(pagePath)
      await expect(page.getByRole('status')).toContainText(/Loading/)
    } finally {
      response.resolve()
    }
    await expect(page.getByRole('alert')).toHaveText(message)
    await expect(page.getByRole('status')).toHaveCount(0)
  })
}
