import { useEffect, useLayoutEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import axios from 'axios'
import { useTranslation } from 'react-i18next'
import { getPersonAge, getPersonMovies } from './personDetails.js'
import './personOwnPage.css'

function MoviePosterCard({ movie }) {
  const { t } = useTranslation()
  const [imageFailed, setImageFailed] = useState(false)

  let showImage = false
  if (movie.poster_path) {
    showImage = !imageFailed
  }

  let poster
  if (showImage) {
    poster = (
      <img
        className="person-movie-poster"
        src={`https://image.tmdb.org/t/p/w342${movie.poster_path}`}
        alt={t('personOwnPage.posterAlt', { title: movie.title })}
        loading="lazy"
        onError={() => setImageFailed(true)}
      />
    )
  } else {
    poster = (
      <div className="person-movie-poster person-movie-placeholder">
        <span>{movie.title}<br />{t('personOwnPage.noPoster')}</span>
      </div>
    )
  }

  let roleText
  if (movie.roles.length > 0) {
    roleText = movie.roles.join(', ')
  } else {
    roleText = t('personOwnPage.noRole')
  }

  return (
    <li className="person-movie-card">
      <Link to={`/movieownpage/${movie.id}`} aria-label={movie.title}>
        {poster}
        <p className="person-movie-title">{movie.title}</p>
      </Link>
      <p className="person-movie-role">{roleText}</p>
    </li>
  )
}

function MoviePosters({ movies, showAll = false }) {
  const { t } = useTranslation()

  if (movies.length === 0) {
    return <p>{t('personOwnPage.noMovies')}</p>
  }

  let listClass
  if (showAll) {
    listClass = 'person-movies-grid'
  } else {
    listClass = 'person-movies-preview'
  }

  return (
    <ul className={listClass}>
      {movies.map(movie => <MoviePosterCard key={movie.id} movie={movie} />)}
    </ul>
  )
}

function AllMovies({ person, movies }) {
  const { t } = useTranslation()

  return (
    <article className="person-detail-page person-movies-page">
      <Link className="person-back-link" to={`/personownpage/${person.id}`}>← {person.name}</Link>
      <h1>{t('personOwnPage.allMoviesTitle', { name: person.name, count: movies.length })}</h1>
      <p className="person-movies-description">{t('personOwnPage.mostPopularFirst')}</p>
      <MoviePosters movies={movies} showAll />
    </article>
  )
}

export default function PersonOwnPage({ showMovies = false }) {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const tmdbLang = i18n.resolvedLanguage === 'en' ? 'en-US' : 'fi-FI'

  const [result, setResult] = useState({ id: null, lang: null, person: null, loading: true, error: null })
  const [failedImage, setFailedImage] = useState(null)

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [id, showMovies])

  useEffect(() => {
    const controller = new AbortController()

    axios.get(`${import.meta.env.VITE_API_URL}/api/people/${encodeURIComponent(id)}`, {
      params: { language: tmdbLang },
      signal: controller.signal,
    }).then(({ data }) => {
      setResult({ id, lang: tmdbLang, person: data, loading: false, error: null })
    }).catch(error => {
      if (controller.signal.aborted) {
        return
      }

      let errorMessage = t('personOwnPage.fetchError')
      if (error.response?.data?.error?.message) {
        errorMessage = error.response.data.error.message
      }

      setResult({
        id,
        lang: tmdbLang,
        person: null,
        loading: false,
        error: errorMessage,
      })
    })

    return () => controller.abort()
  }, [id, tmdbLang, t])

  let currentResult
  if (result.id === id && result.lang === tmdbLang) {
    currentResult = result
  } else {
    currentResult = { person: null, loading: true, error: null }
  }
  const { person, loading, error } = currentResult

  if (loading) {
    return <p className="person-page-status" role="status">{t('personOwnPage.loading')}</p>
  } else if (error) {
    return <p className="person-page-status" role="alert">{error}</p>
  } else if (!person) {
    return null
  }

  const movies = getPersonMovies(person.movie_credits)
  if (showMovies) {
    return <AllMovies person={person} movies={movies} />
  }

  const previewMovies = movies.slice(0, 6)
  let allMoviesLink
  if (movies.length > previewMovies.length) {
    allMoviesLink = (
      <Link className="person-action" to={`/personownpage/${person.id}/movies`}>
        {t('personOwnPage.allMoviesLink', { count: movies.length })}
      </Link>
    )
  } else {
    allMoviesLink = null
  }

  let showImage = false
  if (person.profile_path) {
    showImage = failedImage !== person.profile_path
  }

  let portrait
  if (showImage) {
    portrait = (
      <img
        className="person-detail-portrait"
        src={`https://image.tmdb.org/t/p/w500${person.profile_path}`}
        alt={person.name}
        onError={() => setFailedImage(person.profile_path)}
      />
    )
  } else {
    portrait = <div className="person-portrait-placeholder">{t('personOwnPage.noPhoto')}</div>
  }

  let biography
  if (person.biography) {
    biography = person.biography
  } else {
    biography = t('personOwnPage.noBiography')
  }

  const department = person.known_for_department
    ? t(`personOwnPage.departments.${person.known_for_department}`, { defaultValue: t('personOwnPage.unknown') })
    : t('personOwnPage.unknown')

  let birthday
  if (person.birthday) {
    birthday = person.birthday
  } else {
    birthday = t('personOwnPage.unknown')
  }

  const age = getPersonAge(person.birthday, person.deathday)
  let ageContent
  if (age !== null) {
    let ageText
    if (person.deathday) {
      ageText = t('personOwnPage.ageAtDeath', { age })
    } else if (age === 1) {
      ageText = t('personOwnPage.ageOneYear')
    } else {
      ageText = t('personOwnPage.ageYears', { age })
    }
    ageContent = <span className="person-age">{ageText}</span>
  } else {
    ageContent = null
  }

  let placeOfBirth
  if (person.place_of_birth) {
    placeOfBirth = person.place_of_birth
  } else {
    placeOfBirth = t('personOwnPage.unknown')
  }

  let deathdayContent
  if (person.deathday) {
    deathdayContent = (
      <div>
        <dt>{t('personOwnPage.deathday')}</dt>
        <dd>{person.deathday}</dd>
      </div>
    )
  } else {
    deathdayContent = null
  }

  return (
    <article className="person-detail-page">
      <div className="person-detail-layout">
        <div className="person-portrait-column">
          {portrait}
        </div>

        <section className="person-overview" aria-labelledby="person-title">
          <h1 id="person-title">{person.name}</h1>
          <h2>{t('personOwnPage.biography')}</h2>
          <p>{biography}</p>
        </section>

        <aside className="person-details" aria-labelledby="person-details-title">
          <h2 id="person-details-title">{t('personOwnPage.personalInfo')}</h2>
          <dl className="person-facts">
            <div>
              <dt>{t('personOwnPage.department')}</dt>
              <dd>{department}</dd>
            </div>
            <div>
              <dt>{t('personOwnPage.birthday')}</dt>
              <dd>{birthday} {ageContent}</dd>
            </div>
            <div>
              <dt>{t('personOwnPage.placeOfBirth')}</dt>
              <dd>{placeOfBirth}</dd>
            </div>
            {deathdayContent}
          </dl>
        </aside>
      </div>

      <section className="person-movies" aria-labelledby="person-movies-title">
        <h2 id="person-movies-title">{t('personOwnPage.movies')}</h2>
        <MoviePosters movies={previewMovies} />
        {allMoviesLink}
      </section>
    </article>
  )
}