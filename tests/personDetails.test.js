import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
  getFinnishDepartment,
  getPersonAge,
  getPersonMovies,
} from '../src/pages/personOwnPage/personDetails.js'

describe('getPersonAge', () => {
  const referenceDate = new Date('2026-11-24T00:00:00')

  test('returns the age before this years birthday', () => {
    assert.equal(getPersonAge('2002-11-25', null, referenceDate), 23)
  })

  test('increases the age on the birthday', () => {
    assert.equal(getPersonAge('2002-11-24', null, referenceDate), 24)
  })

  test('returns the age at death', () => {
    assert.equal(getPersonAge('2000-11-25', '2020-11-24', referenceDate), 19)
  })

  test('returns null for an invalid birthday', () => {
    assert.equal(getPersonAge('2000-02-30', null, referenceDate), null)
  })
})

describe('getFinnishDepartment', () => {
  test('translates a known department into Finnish', () => {
    assert.equal(getFinnishDepartment('Acting'), 'Näytteleminen')
  })

  test('uses the fallback for an unknown department', () => {
    assert.equal(getFinnishDepartment('Animation'), 'Ei tiedossa.')
  })
})

describe('getPersonMovies', () => {
  test('returns an empty list when credits are missing', () => {
    assert.deepEqual(getPersonMovies(), [])
  })

  test('merges cast and crew credits for the same movie', () => {
    const movies = getPersonMovies({
      cast: [{ id: 42, character: 'Detective' }],
      crew: [{ id: 42, job: 'Director' }],
    })

    assert.equal(movies.length, 1)
    assert.deepEqual(movies[0].roles, ['Detective', 'Director'])
  })

  test('sorts movies from highest to lowest popularity', () => {
    const movies = getPersonMovies({
      cast: [{ id: 42, popularity: 3 }, { id: 43, popularity: 10 }],
      crew: [{ id: 44, popularity: 7 }],
    })

    assert.deepEqual(movies.map(movie => movie.id), [43, 44, 42])
  })
})
