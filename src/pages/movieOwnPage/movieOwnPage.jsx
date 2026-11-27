import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import axios from 'axios'
import './movieOwnPage.css'
import { fetchMovieReviews } from '../Reviews/Reviews.jsx'
import { useTranslation } from 'react-i18next'

function getCreditKey(person) {
  if (person.credit_id) {
    return person.credit_id
  } else if (person.job) {
    return `${person.id}-${person.job}`
  } else {
    return person.id
  }
}

function ReviewAvatar({ nickname, avatarUrl }) {
  const [imageError, setImageError] = useState(false)

  useEffect(() => {
    setImageError(false)
  }, [avatarUrl])

  const initials = (nickname || '?').slice(0, 2).toUpperCase()

  return (
    <span className="movie-review-avatar">
      {avatarUrl && !imageError ? (
        <img
          src={avatarUrl}
          alt={nickname || ''}
          className="movie-review-avatar-img"
          onError={() => setImageError(true)}
        />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </span>
  )
}

function PersonCard({ person, role }) {
  const { t } = useTranslation()
  const [imageFailed, setImageFailed] = useState(false)

  let showImage = false
  if (person.profile_path) {
    showImage = !imageFailed
  }

  let portrait
  if (showImage) {
    portrait = (
      <img
        src={`https://image.tmdb.org/t/p/w185${person.profile_path}`}
        alt={person.name}
        loading="lazy"
        onError={() => setImageFailed(true)}
      />
    )
  } else {
    let initials = ''
    if (person.name) {
      initials = person.name.split(' ').map(part => part[0]).slice(0, 2).join('')
    }
    portrait = (
      <div className="movie-person-placeholder" role="img" aria-label={t('movieOwnPage.noPhotoAria', { name: person.name })}>
        <span aria-hidden="true">{initials}</span>
      </div>
    )
  }

  let roleText
  if (role) {
    roleText = <p className="movie-person-role">{role}</p>
  } else {
    roleText = null
  }

  return (
    <li className="movie-person-card">
      <Link to={`/personownpage/${person.id}`}>
        {portrait}
        <p className="movie-person-name">{person.name}</p>
      </Link>
      {roleText}
    </li>
  )
}

function CastAndCrew({ movie, cast, crew }) {
  const { t } = useTranslation()
  let castContent
  if (cast.length > 0) {
    castContent = (
      <ul className="movie-people-grid">
        {cast.map(person => (
          <PersonCard key={getCreditKey(person)} person={person} role={person.character} />
        ))}
      </ul>
    )
  } else {
    castContent = <p>{t('movieOwnPage.noCast')}</p>
  }

  let crewContent
  if (crew.length > 0) {
    crewContent = (
      <ul className="movie-people-grid">
        {crew.map(person => (
          <PersonCard key={getCreditKey(person)} person={person} role={person.job} />
        ))}
      </ul>
    )
  } else {
    crewContent = <p>{t('movieOwnPage.noCrew')}</p>
  }

  return (
    <article className="movie-detail-page movie-credits-page">
      <Link className="movie-back-link" to={`/movieownpage/${movie.id}`}>← {movie.title}</Link>
      <h1>{t('movieOwnPage.allActorsAndCrew')}</h1>
      <section aria-labelledby="full-cast-title">
        <h2 id="full-cast-title">{t('movieOwnPage.castCount', { count: cast.length })}</h2>
        {castContent}
      </section>
      <section aria-labelledby="full-crew-title">
        <h2 id="full-crew-title">{t('movieOwnPage.crewCount', { count: crew.length })}</h2>
        {crewContent}
      </section>
    </article>
  )
}

export default function MovieOwnPage({ showCredits = false }) {
  const { id } = useParams()
  const [reviews, setReviews] = useState([]);
  const { t, i18n } = useTranslation()
  const tmdbLang = i18n.resolvedLanguage === 'en' ? 'en-US' : 'fi-FI'

  const [result, setResult] = useState({ id: null, lang: null, movie: null, loading: true, error: null })

  useEffect(() => {
    const controller = new AbortController()

    axios.get(`${import.meta.env.VITE_API_URL}/api/movies/${encodeURIComponent(id)}`, {
      params: { language: tmdbLang },
      signal: controller.signal,
    }).then(({ data }) => {
      setResult({ id, lang: tmdbLang, movie: data, loading: false, error: null })
    }).catch(error => {
      if (controller.signal.aborted) {
        return
      }

      let errorMessage = t('movieOwnPage.fetchError')
      if (error.response) {
        if (error.response.data) {
          if (error.response.data.error) {
            if (error.response.data.error.message) {
              errorMessage = error.response.data.error.message
            }
          }
        }
      }


      setResult({
        id,
        lang: tmdbLang,
        movie: null,
        loading: false,
        error: errorMessage,
      })
})
      
    return () => controller.abort()
  }, [id, tmdbLang, t])

  // reviews
useEffect(() => {
  if (!id) return

  let cancelled = false

  fetchMovieReviews(id)
    .then(data => {
      if (!cancelled) {
        setReviews(Array.isArray(data) ? data : [])
      }
    })
    .catch(() => {
      if (!cancelled) {
        setReviews([])
      }
    })

  return () => {
    cancelled = true
  }
}, [id])

//reviews

  let currentResult
  if (result.id === id && result.lang === tmdbLang) {
    currentResult = result
  } else {
    currentResult = { movie: null, loading: true, error: null }
  }
  const { movie, loading, error } = currentResult

  if (loading) {
    return <p className="movie-page-status" role="status">{t('movieOwnPage.loading')}</p>
  } else if (error) {
    return <p className="movie-page-status" role="alert">{error}</p>
  } else if (!movie) {
    return null
  }

  return <MovieDetails movie={movie} reviews={reviews} showCredits={showCredits} />
}

export function MovieDetails({ movie, reviews, showCredits }) {
  const { t } = useTranslation()
  const cast = movie.credits?.cast || []
  const crew = movie.credits?.crew || []

  if (showCredits) {
    return <CastAndCrew movie={movie} cast={cast} crew={crew} />
  }

  const reviewState = reviews.length === 0 ? 'Ei arvosteluja vielä' : ''

  let poster
  if (movie.poster_path) {
    poster = (
      <img
        src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
        alt={t('movieOwnPage.posterAlt', { title: movie.title })}
        className="movie-detail-poster"
      />
    )
  } else {
    poster = <div className="movie-poster-placeholder">{t('movieOwnPage.noPoster')}</div>
  }

  let releaseYearText
  if (movie.release_date) {
    releaseYearText = <span className="movie-release-year">({movie.release_date.slice(0, 4)})</span>
  } else {
    releaseYearText = null
  }

  let ratingText = t('movieOwnPage.notRated')
  if (movie.vote_count > 0) {
    if (Number.isFinite(movie.vote_average)) {
      ratingText = `${movie.vote_average.toFixed(1)}/10`
    }
  }

  let overview
  if (movie.overview) {
    overview = movie.overview
  } else {
    overview = t('movieOwnPage.noOverview')
  }

  let genres = []
  if (movie.genres) {
    genres = movie.genres
  }

  let genreContent
  if (genres.length > 0) {
    genreContent = (
      <ul className="movie-genre-list">
        {genres.map(genre => <li key={genre.id}>{genre.name}</li>)}
      </ul>
    )
  } else {
    genreContent = <p>{t('movieOwnPage.noGenres')}</p>
  }

  const mainCast = cast.slice(0, 6)
  let mainCastContent
  if (mainCast.length > 0) {
    mainCastContent = (
      <ul className="movie-cast-row">
        {mainCast.map(person => (
          <PersonCard key={getCreditKey(person)} person={person} role={person.character} />
        ))}
      </ul>
    )
  } else {
    mainCastContent = <p>{t('movieOwnPage.noCast')}</p>
  }

  return (
    <article className="movie-detail-page">
      <div className="movie-detail-layout">
        <div className="movie-poster-column">
          {poster}

          <div className="movie-lists-control">
            <Link
              to={`/movieownpage/${movie.id}/lists`}
              className="movie-action movie-lists-button"
              aria-describedby="movie-lists-tooltip"
            >
              {t('movieOwnPage.lists')}
            </Link>
            <span id="movie-lists-tooltip" role="tooltip" className="movie-lists-tooltip">
              {t('movieOwnPage.viewMovieLists')}
            </span>
          </div>
        </div>

        <section className="movie-overview" aria-labelledby="movie-title">
          <div className="movie-heading">
            <h1 id="movie-title">
              {movie.title}{' '}
              {releaseYearText}
            </h1>
            <div className="movie-rating" aria-label={t('movieOwnPage.ratingAria', { rating: ratingText })}>
              <span className="movie-rating-label">TMDB</span>
              <strong>{ratingText}</strong>
            </div>
          </div>
          <p>{overview}</p>
        </section>

        <aside className="movie-genres" aria-labelledby="movie-genres-title">
          <h2 id="movie-genres-title">{t('movieOwnPage.genres')}</h2>
          {genreContent}
        </aside>
      </div>

      <section className="movie-main-cast" aria-labelledby="movie-cast-title">
        <h2 id="movie-cast-title">{t('movieOwnPage.mainCast')}</h2>
        {mainCastContent}
        <Link className="movie-action movie-credits-button" to={`/movieownpage/${movie.id}/cast`}>
          {t('movieOwnPage.allActorsAndCrew')}
        </Link>
      </section>

      <section className="movie-reviews" aria-labelledby="movie-reviews-title">
        <h2 className="movie-reviews-header">Arvostelut
          <button type="button">
              <Link to={`/Reviews/${movie.id}`} className="nav-link">Luo arvostelu</Link>
          </button>
        </h2>
        <div>
          <ul className="movie-reviews-list">
            {reviews.map((review) => (
            <li className="movie-reviews-box" key={review.log_id}>
              <div className="movie-review-author">
                <ReviewAvatar nickname={review.nickname} avatarUrl={review.avatar_url} />
                <p className="movie-review-text"> {review.nickname}   {review.created_at?.split('T')[0]} </p>
              </div>
              <p className="movie-review-text">{review.review_text}</p>
              <div >{[1,2,3,4,5].map((star) => 
              <span key={star} className={review.rating >= star ? "fa fa-star checked" : "fa fa-star"}></span>
              )}
              </div>

            </li>
           ))}</ul>

        </div>
        <p>{reviewState}</p>
        {/* <h2 id="movie-reviews-title">{t('movieOwnPage.reviews')}</h2>
        <p>{t('movieOwnPage.noReviews')}</p> */}
      </section>
    </article>
  )
}
