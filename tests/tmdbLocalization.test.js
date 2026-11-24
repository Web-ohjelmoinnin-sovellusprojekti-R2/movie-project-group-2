import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { localizeMovieTitles } from '../api/services/tmdbLocalization.js'

describe('localizeMovieTitles', () => {
  test('uses the Finnish translation when it is available', () => {
    const movies = [{
      id: 42,
      title: 'Le Voyage',
      original_title: 'Le Voyage',
      translations: {
        translations: [{ iso_639_1: 'fi', data: { title: 'Matka' } }],
      },
    }]
    const englishMovies = [{ id: 42, title: 'The Journey' }]

    const [movie] = localizeMovieTitles(movies, englishMovies)

    assert.equal(movie.title, 'Matka')
  })

  test('falls back to English when the Finnish translation is missing', () => {
    const movies = [{ id: 42, title: 'Le Voyage', original_title: 'Le Voyage' }]
    const englishMovies = [{ id: 42, title: 'The Journey' }]

    const [movie] = localizeMovieTitles(movies, englishMovies)

    assert.equal(movie.title, 'The Journey')
  })

  test('keeps the original title when no translation is available', () => {
    const movies = [{ id: 42, title: 'Le Voyage', original_title: 'Le Voyage' }]

    const [movie] = localizeMovieTitles(movies)

    assert.equal(movie.title, 'Le Voyage')
  })
})
