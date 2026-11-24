import { test, expect } from './fixtures.js'

function movies(label, idBase, pageNumber) {
  return Array.from({ length: 18 }, (_, index) => ({
    id: idBase + pageNumber * 100 + index,
    title: `${label} ${pageNumber}-${index + 1}`,
  }))
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/movies/popular?**', route => {
    const params = new URL(route.request().url()).searchParams
    return route.fulfill({ json: movies('Popular', 1000, Number(params.get('page'))) })
  })
  await page.goto('/films')
  await expect(page.getByText('Popular 1-1', { exact: true })).toBeVisible()
})

test('Load more keeps page 1 and appends page 2 exactly once', async ({ page }) => {
  const loadMore = page.getByRole('button', { name: 'Load more' })
  const nextResponse = page.waitForResponse('**/api/movies/popular?**')
  await loadMore.click()
  const url = new URL((await nextResponse).url())
  expect(url.searchParams.get('page')).toBe('2')
  const expected = [...movies('Popular', 1000, 1), ...movies('Popular', 1000, 2)]
  const links = page.getByRole('main').getByRole('link')
  await expect(links).toHaveCount(expected.length)
  expect(await links.evaluateAll(items => items.map(link => link.getAttribute('href'))))
    .toEqual(expected.map(movie => `/movieownpage/${movie.id}`))
})

test('changing genre and year starts the filtered results at page 1', async ({ page }) => {
  await page.route('**/api/discover/movie?**', route => {
    const params = new URL(route.request().url()).searchParams
    const label = `${params.get('with_genres')}/${params.get('primary_release_year')}`
    return route.fulfill({ json: movies(label, 2000, Number(params.get('page'))) })
  })
  const apply = page.getByRole('button', { name: 'Apply filters' })
  await page.getByRole('combobox', { name: 'Genre' }).selectOption('28')
  await page.getByRole('combobox', { name: 'Year' }).selectOption('2023')
  await apply.click()
  await expect(page.getByText('28/2023 1-1', { exact: true })).toBeVisible()
  const more = page.waitForResponse('**/api/discover/movie?**')
  await page.getByRole('button', { name: 'Load more' }).click()
  await more
  await page.getByRole('combobox', { name: 'Genre' }).selectOption('35')
  await page.getByRole('combobox', { name: 'Year' }).selectOption('2024')
  await apply.click()
  await expect(page.getByText('35/2024 1-1', { exact: true })).toBeVisible()
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(18)
  await expect(page.getByText('28/2023 1-1', { exact: true })).toHaveCount(0)
})

test('loading more after a title search never mixes popular movies into the results', async ({ page }) => {
  await page.route('**/api/search?**', route => {
    const params = new URL(route.request().url()).searchParams
    const results = params.get('query') === 'The Journey'
      ? movies('The Journey', 3000, Number(params.get('page') || 1))
      : []
    return route.fulfill({ json: results })
  })
  await page.getByRole('textbox', { name: 'Search for a movie...' }).fill('The Journey')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(page.getByText('The Journey 1-1', { exact: true })).toBeVisible()

  const more = page.getByRole('button', { name: 'Load more' })
  if (await more.isVisible() && await more.isEnabled()) {
    await more.click()
    await expect(page.getByRole('status')).toHaveCount(0)
  }
  const results = page.getByRole('main').getByRole('listitem')
  await expect(results.first()).toContainText('The Journey')
  await expect(results.filter({ hasText: 'Popular' })).toHaveCount(0)
})
