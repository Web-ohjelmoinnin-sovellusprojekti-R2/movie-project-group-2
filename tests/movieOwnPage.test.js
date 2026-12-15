import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { createInstance } from 'i18next'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router'
import { createServer } from 'vite'
import english from '../src/locales/en.json' with { type: 'json' }
import finnish from '../src/locales/fi.json' with { type: 'json' }

describe('movie detail page', () => {
  const i18n = createInstance()
  const movie = { id: 42, title: 'The Journey' }
  const cast = Array.from({ length: 7 }, (_, index) => ({
    id: index + 1,
    name: `Actor ${index + 1}`,
    character: `Character ${index + 1}`,
  }))
  let vite
  let MovieOwnPage
  let MovieDetails

  before(async () => {
    await i18n.init({
      lng: 'en',
      resources: { en: { translation: english }, fi: { translation: finnish } },
    })
    vite = await createServer({
      configFile: false,
      envFile: false,
      appType: 'custom',
      esbuild: { jsx: 'automatic' },
      optimizeDeps: { noDiscovery: true, include: [] },
      server: { middlewareMode: true, hmr: false, watch: null },
    })
    const page = await vite.ssrLoadModule('/src/pages/movieOwnPage/movieOwnPage.jsx')
    MovieOwnPage = page.default
    MovieDetails = page.MovieDetails
  })

  after(async () => {
    await vite?.close()
  })

  function renderPage(element) {
    return renderToStaticMarkup(createElement(I18nextProvider, { i18n },
      createElement(MemoryRouter, { initialEntries: ['/movieownpage/42'] },
        createElement(Routes, null,
          createElement(Route, { path: '/movieownpage/:id', element }),
        ),
      ),
    ))
  }

  function renderMovieDetails(props = {}) {
    return renderPage(createElement(MovieDetails, { movie, reviews: [], ...props }))
  }

  test('shows a loading status while the movie is being fetched', () => {
    const html = renderPage(createElement(MovieOwnPage))

    assert.match(html, /role="status">Loading movie/)
  })

  test('shows the title, release year, TMDB rating, overview, and genre', () => {
    const html = renderMovieDetails({
      movie: {
        ...movie,
        release_date: '2026-11-24',
        vote_count: 10,
        vote_average: 8.26,
        overview: 'A journey through the mountains.',
        genres: [{ id: 12, name: 'Adventure' }],
      },
    })

    assert.match(html, /<h1[^>]*>The Journey/)
    assert.match(html, /\(2026\)/)
    assert.match(html, /8\.3\/10/)
    assert.ok(html.includes('A journey through the mountains.'))
    assert.ok(html.includes('<li>Adventure</li>'))
  })

  test('shows fallbacks when details and reviews are missing', () => {
    const html = renderMovieDetails({ movie: { ...movie, vote_count: 0, vote_average: 8 } })

    assert.ok(html.includes('Not rated'))
    assert.ok(html.includes('No overview available.'))
    assert.ok(html.includes('No genres available.'))
    assert.ok(html.includes('No cast information available.'))
    assert.match(html, /<h2 id="movie-reviews-title">Reviews<\/h2>/)
    assert.match(html, /<a [^>]*href="\/Reviews\/42"[^>]*>Write a review<\/a>/)
    assert.ok(html.includes('No reviews yet'))
  })

  test('shows Finnish labels when the page language changes to Finnish', async () => {
    await i18n.changeLanguage('fi')
    try {
      const html = renderMovieDetails()

      assert.match(html, /<h2 id="movie-reviews-title">Arvostelut<\/h2>/)
      assert.match(html, /<a [^>]*href="\/Reviews\/42"[^>]*>Luo arvostelu<\/a>/)
      assert.ok(html.includes('Ei arvosteluja vielä'))
    } finally {
      await i18n.changeLanguage('en')
    }
  })

  test('shows up to six main cast members and links to the full credits', () => {
    const html = renderMovieDetails({ movie: { ...movie, credits: { cast } } })

    assert.equal((html.match(/class="movie-person-card"/g) ?? []).length, 6)
    assert.ok(html.includes('href="/personownpage/6"'))
    assert.ok(!html.includes('href="/personownpage/7"'))
    assert.ok(html.includes('href="/movieownpage/42/cast"'))
  })

  test('shows the complete cast and crew on the credits page', () => {
    const html = renderMovieDetails({
      showCredits: true,
      movie: {
        ...movie,
        credits: { cast, crew: [{ id: 8, name: 'Ada Director', job: 'Director' }] },
      },
    })

    assert.ok(html.includes('Cast (7)'))
    assert.ok(html.includes('Crew (1)'))
    assert.ok(html.includes('Character 7'))
    assert.ok(html.includes('Ada Director'))
    assert.ok(html.includes('class="movie-person-role">Director<'))
    assert.ok(html.includes('href="/movieownpage/42"'))
  })

  test('shows review text, its star rating, and links for the movie', () => {
    const html = renderMovieDetails({
      reviews: [{ log_id: 1, review_text: 'A great adventure.', rating: '4.0' }],
    })

    assert.ok(html.includes('A great adventure.'))
    assert.ok(!html.includes('No reviews yet'))
    assert.equal((html.match(/class="fa fa-star checked"/g) ?? []).length, 4)
    assert.ok(html.includes('href="/Reviews/42"'))
    assert.ok(html.includes('href="/movieownpage/42/lists"'))
  })
})
