import { test, expect } from './fixtures.js'

test('a guest can browse and open public lists', async ({ page, request, account }) => {
  const login = await request.post('/api/auth/login', { data: account })
  expect(login.status()).toBe(200)
  const publicList = await request.post('/api/lists', {
    data: { title: 'Public film night', movieIds: [42] },
  })
  expect(publicList.status()).toBe(201)
  const { list: { list_id: publicId } } = await publicList.json()
  const privateList = await request.post('/api/lists', {
    data: { title: 'Private film night', is_private: true },
  })
  expect(privateList.status()).toBe(201)
  const { list: { list_id: privateId } } = await privateList.json()

  await page.goto('/lists')
  await expect(page.getByRole('heading', { name: 'Sign in to view your lists', level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Community lists', level: 2 })).toBeVisible()
  const publicLink = page.getByRole('link', { name: 'Public film night' })
  await expect(publicLink).toBeVisible()
  await expect(page.getByRole('link', { name: 'Private film night' })).toHaveCount(0)
  const createListLink = page.getByRole('link', { name: 'Create your own list' })
  await createListLink.click()
  await expect(page).toHaveURL(/\/register$/)
  await page.goBack()

  await publicLink.click()
  await expect(page).toHaveURL(new RegExp(`/lists/${publicId}$`))
  await expect(page.getByRole('heading', { name: 'Public film night' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Edit or delete this list' })).toHaveCount(0)

  await page.goto('/movieownpage/42/lists')
  await expect(publicLink).toBeVisible()
  await page.goto(`/lists/${privateId}`)
  await expect(page.getByRole('alert')).toHaveText('Listaa ei löytynyt.')

  await page.goto('/lists/new')
  await expect(page).toHaveURL(/\/login$/)
  await page.goto(`/lists/${publicId}/edit`)
  await expect(page).toHaveURL(/\/login$/)

  expect((await page.request.post('/api/auth/login', { data: account })).status()).toBe(200)
  await page.goto('/lists')
  await expect(page.getByRole('heading', { name: 'My lists', level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Private film night' })).toBeVisible()
  await createListLink.click()
  await expect(page).toHaveURL(/\/lists\/new$/)
  await expect(page.getByRole('heading', { name: 'New List' })).toBeVisible()
})

test('a guest returns to the original list form after login and loses access on logout', async ({ page, account }) => {
  await page.goto('/lists/new')
  await expect(page).toHaveURL(/\/login$/)
  const form = page.locator('main form')
  await form.locator('input[type=email]').fill(account.email)
  await form.locator('input[type=password]').fill(account.password)
  await form.getByRole('button').click()
  await expect(page).toHaveURL(/\/lists\/new$/)
  const title = page.getByRole('heading', { name: 'New List' })
  await expect(title).toBeVisible()
  await page.reload()
  await expect(title).toBeVisible()

  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Sign In' })).toBeVisible()
  await expect(title).toHaveCount(0)
  await page.goto('/lists/new')
  await expect(page).toHaveURL(/\/login$/)
  await page.reload()
  await expect(page.locator('input[type=password]')).toBeVisible()
  expect((await page.request.get('/api/auth/me')).status()).toBe(401)
})

test('a newly created group remains in My groups after a reload', async ({ page, account }) => {
  const login = await page.request.post('/api/auth/login', { data: account })
  expect(login.status()).toBe(200)
  await page.goto('/groups')
  await page.getByRole('button', { name: 'Luo ryhmä' }).click()
  await page.getByRole('textbox').fill('Friday film club')
  await page.locator('form').getByRole('button').click()
  const group = page.getByText('Friday film club', { exact: true })
  await expect(group).toBeVisible()
  await page.reload()
  await expect(group).toBeVisible()
})
