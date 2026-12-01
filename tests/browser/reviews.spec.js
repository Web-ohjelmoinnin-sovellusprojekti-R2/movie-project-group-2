import { test, expect } from './fixtures.js'

test('a homepage review opens the reviewed movie for a signed-out visitor', async ({ page, request, account }) => {
  const movieId = 842
  const text = `A homepage review by ${account.email}`
  await expect((await request.post('/api/auth/login', { data: account })).status()).toBe(200)
  await expect((await request.post('/api/review', {
    data: { id: movieId, rating: 4.5, review: text, privateReview: false, rewatch: false },
  })).status()).toBe(201)

  await page.route(`**/api/movies/${movieId}?**`, route => route.fulfill({
    json: { id: movieId, title: 'Film night' },
  }))
  await page.goto('/')

  const recent = page.getByRole('region', { name: 'Most recent reviews' })
  await expect(recent.getByRole('heading')).toBeVisible()
  const review = recent.getByRole('link').filter({ hasText: text })
  await expect(review).toHaveAttribute('href', `/movieownpage/${movieId}`)
  await review.click()
  await expect(page).toHaveURL(`/movieownpage/${movieId}`)
  await expect(page.getByRole('heading', { name: 'Film night' })).toBeVisible()
  await expect(page.getByText(text)).toBeVisible()
})

test('homepage review titles follow the language switch', async ({ page }) => {
  await page.route('**/api/reviews/recent?language=*', route => {
    const lang = new URL(route.request().url()).searchParams.get('language')
    return route.fulfill({
      json: [{
        log_id: 1,
        movie_id: 12,
        movie: { title: lang === 'fi-FI' ? 'Nemoa etsimässä' : 'Finding Nemo' },
        nickname: 'Movie fan',
        rating: 4.5,
        review_text: 'A review',
      }],
    })
  })

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Finding Nemo' })).toBeVisible()
  await page.getByRole('button', { name: 'FI', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Nemoa etsimässä' })).toBeVisible()
  await page.getByRole('button', { name: 'EN', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Finding Nemo' })).toBeVisible()
})

const allowedRatings = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]

async function openReview(page, account, movieId) {
  const login = await page.request.post('/api/auth/login', { data: account })
  expect(login.status()).toBe(200)
  // Supply the star glyph locally so each half has a real click area.
  await page.route('**/font-awesome.min.css', route => route.fulfill({
    contentType: 'text/css', body: '.fa-star::before { content: "★"; }',
  }))
  await page.route(`**/api/movie/${movieId}`, route => route.fulfill({
    json: { id: movieId, title: 'Film night' },
  }))
  await page.goto(`/Reviews/${movieId}`)
}

async function chooseRating(page, rating) {
  const star = page.locator('.star-rating .fa-star').nth(Math.ceil(rating) - 1)
  await expect(star).toBeVisible()
  const { width, height } = await star.boundingBox()
  const fraction = Number.isInteger(rating) ? 0.75 : 0.25
  await star.click({ position: { x: width * fraction, y: height / 2 } })
}

for (const stars of allowedRatings) {
  test(`choosing ${stars} stars submits and saves exactly ${stars}`, async ({ page, account }) => {
    const movieId = 700 + stars * 2
    const text = `A ${stars}-star review by ${account.email}`
    await openReview(page, account, movieId)
    await chooseRating(page, stars)
    await page.locator('form textarea').fill(text)

    const submitted = page.waitForResponse(response =>
      new URL(response.url()).pathname === '/api/review' && response.request().method() === 'POST')
    await page.getByRole('button', { name: 'lähetä' }).click()
    const response = await submitted
    expect(response.request().postDataJSON().rating).toBe(stars)
    expect(response.status()).toBe(201)

    const feed = await page.request.get(`/api/${movieId}/reviews`)
    expect(feed.status()).toBe(200)
    const saved = (await feed.json()).find(row => row.review_text === text)
    expect(saved).toBeDefined()
    expect(Number(saved.rating)).toBe(stars)
  })
}

test('the form blocks an empty rating and any manually entered off-step value before sending', async ({ page, account }) => {
  await openReview(page, account, 720)
  await page.locator('form textarea').fill('Checking the rating picker.')

  // Record everything the form sends, independently of backend validation.
  const sentRatings = []
  await page.route('**/api/review', route => {
    sentRatings.push(route.request().postDataJSON().rating)
    return route.fulfill({ status: 204 })
  })
  const submit = page.getByRole('button', { name: 'lähetä' })
  if (await submit.isEnabled()) await submit.click()

  // A star-only picker has no free-text entry. If it offers a numeric editor,
  // invalid text must also be blocked, even when it is close to a valid choice.
  const editor = page.locator('.star-rating').getByRole('spinbutton')
    .or(page.locator('.star-rating').getByRole('textbox'))
  if (await editor.isVisible()) {
    for (const value of ['0.1', '2.51', '4.2', '5.5']) {
      await editor.fill(value)
      if (await submit.isEnabled()) await submit.click()
    }
  }

  // A valid submission confirms the observer is active and flushes the preceding actions.
  await chooseRating(page, 5)
  const finalResponse = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/review' && response.request().postDataJSON().rating === 5)
  await submit.click()
  await finalResponse
  expect(sentRatings).toEqual([5])
})
