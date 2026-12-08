import { randomUUID } from 'node:crypto'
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
  await expect(page.getByLabel('Who can view')).toBeVisible()
})

test('a group admin creates a list without choosing visibility', async ({ page, account }) => {
  expect((await page.request.post('/api/auth/login', { data: account })).status()).toBe(200)
  const groupName = 'Friday & friends'
  const created = await page.request.post('/api/groups', { data: { name: groupName } })
  expect(created.status()).toBe(201)
  const { group } = await created.json()
  const groupPath = `/groups/${group.id}`

  await page.goto(groupPath)
  const createList = page.getByRole('link', { name: 'Luo lista', exact: true })
  await createList.click()
  const heading = page.getByRole('heading', { name: `New list for a ${groupName} group`, exact: true })
  await expect(heading).toBeVisible()
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(page).toHaveURL(groupPath)

  await createList.click()
  await page.reload()
  await expect(heading).toBeVisible()
  await expect(page.getByLabel('Who can view')).toHaveCount(0)

  const listName = 'Friday picks'
  await page.getByLabel('List name').fill(listName)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page).toHaveURL(groupPath)
  await expect(page.getByRole('link', { name: listName })).toBeVisible()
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

test('a group, its settings and its chat survive page reloads', async ({ page, account }) => {
  const login = await page.request.post('/api/auth/login', { data: account })
  expect(login.status()).toBe(200)
  await page.goto('/groups')
  await page.getByRole('link', { name: 'Luo ryhmä' }).click()
  const iconPlaceholder = page.getByText('Ei kuvaa', { exact: true })
  const iconLabel = page.getByText('Ryhmäkuvake', { exact: true })
  await expect(page.getByRole('heading', { name: 'Ryhmän luonti' })).toBeVisible()
  await expect(iconLabel).toHaveCount(0)
  await expect(iconPlaceholder).toHaveCount(0)
  await page.getByRole('textbox', { name: 'Nimi' }).fill('Friday film club')
  await page.getByRole('button', { name: 'Luo ryhmä' }).click()
  const group = page.getByText('Friday film club', { exact: true })
  await expect(group).toBeVisible()
  await expect(iconPlaceholder).toHaveCount(0)
  await page.reload()
  await expect(group).toBeVisible()

  await group.click()
  await expect(page.getByRole('heading', { name: 'Friday film club' })).toBeVisible()
  await expect(iconPlaceholder).toHaveCount(0)
  await page.getByRole('button', { name: 'Muokkaa ryhmää' }).click()
  await expect(page.getByRole('heading', { name: 'Muokkaa ryhmää' })).toBeVisible()
  await expect(iconLabel).toHaveCount(0)
  await expect(iconPlaceholder).toHaveCount(0)
  await page.getByRole('textbox', { name: 'Nimi' }).fill('Friday cinema club')
  await page.getByRole('textbox', { name: 'Kuvaus' }).fill('We meet on Fridays.')
  await page.getByRole('button', { name: 'Tallenna muutokset' }).click()
  await expect(page.getByText('We meet on Fridays.')).toBeVisible()
  await page.getByRole('textbox', { name: 'Kirjoita viesti' }).fill('See you at the cinema!')
  await page.getByRole('button', { name: 'Lähetä' }).click()
  await expect(page.getByRole('log')).toContainText('See you at the cinema!')
  await page.reload()
  await expect(page.getByText('We meet on Fridays.')).toBeVisible()
  const chat = page.getByRole('log')
  const notices = chat.locator('.grouppage-notice')
  await expect(notices).toHaveText([
    /vaihtoi ryhmän nimeksi ”Friday cinema club”\./,
    /muutti ryhmän kuvausta\./,
  ])
  await expect(chat).toContainText('See you at the cinema!')
  await expect(chat.getByRole('button', { name: /Poista viesti/ })).toHaveCount(1)
})

test('a group admin can add someone by nickname and give them immediate room access', async ({ page, account, browser, baseURL }) => {
  const guest = await browser.newContext({ baseURL })
  try {
    expect((await page.request.post('/api/auth/login', { data: account })).status()).toBe(200)
    const credentials = { email: `${randomUUID()}@example.test`, password: 'test-password' }
    const nickname = 'Anna Guest'
    expect((await guest.request.post('/api/auth/register', {
      data: { nickname, ...credentials },
    })).status()).toBe(201)
    expect((await guest.request.post('/api/auth/login', { data: credentials })).status()).toBe(200)

    const roomName = 'Private nickname room'
    const created = await page.request.post('/api/groups', { data: { name: roomName } })
    expect(created.status()).toBe(201)
    const { group } = await created.json()
    expect((await guest.request.get(`/api/groups/${group.id}`)).status()).toBe(404)

    await page.goto(`/groups/${group.id}`)
    await page.getByRole('button', { name: 'Muokkaa ryhmää' }).click()
    await expect(page.getByRole('heading', { name: 'Jäsenet (1/100)' })).toBeVisible()
    const search = page.getByRole('textbox', { name: 'Lisää jäseniä' })
    await search.fill('aNN')
    await search.press('Enter')
    const add = page.getByRole('listitem').filter({ hasText: nickname })
      .getByRole('button', { name: 'Lisää', exact: true })
    await add.click()
    await expect(add).toHaveCount(0)
    const members = page.getByRole('region', { name: 'Jäsenet (2/100)' })
    await expect(members.getByRole('listitem').filter({ hasText: nickname })).toBeVisible()
    await page.getByRole('button', { name: 'Hylkää muutokset' }).click()
    const remove = page.getByRole('button', { name: `Poista ryhmästä ${nickname}` })
    await expect(remove).toBeVisible()

    const guestPage = await guest.newPage()
    await guestPage.goto('/groups')
    await guestPage.getByRole('link', { name: new RegExp(roomName) }).click()
    await guestPage.getByRole('textbox', { name: 'Kirjoita viesti' }).fill('Hello from Anna!')
    await guestPage.getByRole('button', { name: 'Lähetä' }).click()
    await expect(guestPage.getByRole('log')).toContainText('Hello from Anna!')
    await expect(guestPage.getByRole('log')).toContainText(`lisäsi käyttäjän ${nickname} ryhmään.`)

    page.once('dialog', dialog => dialog.accept())
    await remove.click()
    await expect(page.getByRole('log')).toContainText(`poisti käyttäjän ${nickname} ryhmästä.`)
  } finally {
    await guest.close()
  }
})

test('group chat shows a profile picture or initials beside each sender name', async ({ page, account, browser, baseURL }) => {
  const owner = await browser.newContext({ baseURL })
  try {
    const credentials = { email: `${randomUUID()}@example.test`, password: 'test-password' }
    const nickname = 'Chat host'
    const avatarUrl = '/vite.svg'
    expect((await owner.request.post('/api/auth/register', {
      data: { nickname, ...credentials },
    })).status()).toBe(201)
    expect((await owner.request.post('/api/auth/login', { data: credentials })).status()).toBe(200)
    expect((await owner.request.patch('/api/auth/me', {
      data: { email: credentials.email, nickname, avatar_url: avatarUrl },
    })).status()).toBe(200)

    const created = await owner.request.post('/api/groups', { data: { name: 'Chat club', open_join: true } })
    expect(created.status()).toBe(201)
    const { group } = await created.json()
    const path = `/api/groups/${group.id}`
    for (const message of ['Hello!', 'Welcome to the group.']) {
      expect((await owner.request.post(`${path}/messages`, { data: { message_text: message } })).status()).toBe(201)
    }

    expect((await page.request.post('/api/auth/login', { data: account })).status()).toBe(200)
    expect((await page.request.post(`${path}/join`)).status()).toBe(200)
    await page.goto(`/groups/${group.id}`)

    const chat = page.getByRole('log')
    const hostLabel = chat.locator('.grouppage-author', { hasText: nickname })
    const hostImage = hostLabel.locator('img')
    await expect(chat).toContainText('Welcome to the group.')
    await expect(hostLabel).toHaveCount(1)
    await expect(hostImage).toHaveAttribute('src', avatarUrl)
    await expect.poll(() => hostImage.evaluate(image => image.naturalWidth)).toBeGreaterThan(0)

    await page.getByRole('textbox', { name: 'Kirjoita viesti' }).fill('Thanks!')
    await page.getByRole('button', { name: 'Lähetä' }).click()
    const ownLabel = chat.locator('.grouppage-author', { hasText: 'Minä' })
    await expect(ownLabel.getByText('MO', { exact: true })).toBeVisible()

    await page.route('**/vite.svg', route => route.abort())
    await page.reload()
    await expect(hostLabel.getByText('CH', { exact: true })).toBeVisible()
  } finally {
    await owner.close()
  }
})

test('a closed group approves applicants and promotes members from the edit form', async ({ page, account, browser, baseURL }) => {
  const owner = await browser.newContext({ baseURL })
  try {
    const credentials = { email: `${randomUUID()}@example.test`, password: 'test-password' }
    expect((await owner.request.post('/api/auth/register', {
      data: { nickname: 'Group admin', ...credentials },
    })).status()).toBe(201)
    expect((await owner.request.post('/api/auth/login', { data: credentials })).status()).toBe(200)
    const created = await owner.request.post('/api/groups', { data: { name: 'Members-only cinema' } })
    expect(created.status()).toBe(201)
    const { group } = await created.json()
    expect((await owner.request.post('/api/groups', {
      data: { name: 'Open film club', open_join: true },
    })).status()).toBe(201)

    expect((await page.request.post('/api/auth/login', { data: account })).status()).toBe(200)
    await page.goto('/groups')
    await page.getByRole('link', { name: 'Etsi' }).click()
    const closedGroup = page.getByRole('listitem').filter({ hasText: 'Members-only cinema' })
    const openGroup = page.getByRole('listitem').filter({ hasText: 'Open film club' })
    await expect(closedGroup).toBeVisible()
    await expect(openGroup.getByRole('button', { name: 'Liity', exact: true })).toBeVisible()

    const groupSearch = page.getByRole('textbox', { name: 'Hae ryhmää nimellä' })
    const searchButton = page.getByRole('button', { name: 'Hae', exact: true })
    await groupSearch.fill('members-only')
    await searchButton.click()
    await expect(closedGroup).toBeVisible()
    await expect(openGroup).toHaveCount(0)
    await groupSearch.clear()
    await expect(openGroup).toBeVisible()

    const joinRequest = closedGroup.getByRole('button', { name: 'Pyydä liittymistä' })
    await expect(joinRequest).toBeVisible()
    await expect(page.getByText('Ei kuvaa', { exact: true })).toHaveCount(0)
    await joinRequest.click()
    await expect(page.getByText('Odottaa hyväksyntää')).toBeVisible()
    expect((await page.request.get(`/api/groups/${group.id}`)).status()).toBe(404)

    const adminPage = await owner.newPage()
    await adminPage.goto(`/groups/${group.id}`)
    await adminPage.getByRole('button', { name: 'Hyväksy' }).click()
    await expect(adminPage.getByRole('heading', { name: 'Liittymispyynnöt' })).toHaveCount(0)

    await searchButton.click()
    await page.getByRole('link', { name: /Members-only cinema/ }).click()
    await expect(page.getByRole('heading', { name: 'Members-only cinema' })).toBeVisible()
    await expect(page.getByRole('log')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Muokkaa ryhmää' })).toHaveCount(0)

    await adminPage.getByRole('button', { name: 'Muokkaa ryhmää' }).click()
    const members = adminPage.getByRole('region', { name: 'Jäsenet (2/100)' })
    await expect(members.getByRole('listitem')).toHaveCount(2)
    await expect(members.getByRole('listitem').filter({ hasText: 'Group admin' })).toContainText('Ylläpitäjä')

    const description = adminPage.getByRole('textbox', { name: 'Kuvaus' })
    await description.fill('Unsaved group description')
    const memberRow = members.getByRole('listitem').filter({ hasText: 'Movie fan' })
    const promote = memberRow.getByRole('button', { name: 'Tee ylläpitäjäksi Movie fan' })
    await promote.click()
    await expect(memberRow).toContainText('· Ylläpitäjä')
    await expect(promote).toHaveCount(0)
    await expect(description).toHaveValue('Unsaved group description')

    await adminPage.getByRole('button', { name: 'Hylkää muutokset' }).click()
    const promotedMember = adminPage.getByRole('listitem').filter({ hasText: 'Movie fan' })
    await expect(promotedMember).toContainText('Ylläpitäjä')
    await expect(promotedMember.getByRole('button', { name: /Poista ryhmästä/ })).toHaveCount(0)

    await page.reload()
    await expect(page.getByRole('button', { name: 'Muokkaa ryhmää' })).toBeVisible()
  } finally {
    await owner.close()
  }
})
