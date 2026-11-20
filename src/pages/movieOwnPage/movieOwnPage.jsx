import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import axios from 'axios'
import './movieOwnPage.css'
import { fetchMovieReviews } from '../reviews/reviews.jsx'

function getCreditKey(person) {
  if (person.credit_id) {
    return person.credit_id
  } else if (person.job) {
    return `${person.id}-${person.job}`
  } else {
    return person.id
  }
}

function PersonCard({ person, role }) {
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
      <div className="movie-person-placeholder" role="img" aria-label={`${person.name}: kuvaa ei saatavilla`}>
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
    castContent = <p>Näyttelijätietoja ei saatavilla.</p>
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
    crewContent = <p>Työryhmätietoja ei saatavilla.</p>
  }

  return (
    <article className="movie-detail-page movie-credits-page">
      <Link className="movie-back-link" to={`/movieownpage/${movie.id}`}>← {movie.title}</Link>
      <h1>All actors and crew</h1>
      <section aria-labelledby="full-cast-title">
        <h2 id="full-cast-title">Cast ({cast.length})</h2>
        {castContent}
      </section>
      <section aria-labelledby="full-crew-title">
        <h2 id="full-crew-title">Crew ({crew.length})</h2>
        {crewContent}
      </section>
    </article>
  )
}

export default function MovieOwnPage({ listCount = 0, showCredits = false }) {
  const { id } = useParams()
  const [result, setResult] = useState({ id: null, movie: null, loading: true, error: null })
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    const controller = new AbortController()

    axios.get(`${import.meta.env.VITE_API_URL}/api/movies/${encodeURIComponent(id)}`, {
      signal: controller.signal,
    }).then(({ data }) => {
      setResult({ id, movie: data, loading: false, error: null })
    }).catch(error => {
      if (controller.signal.aborted) {
        return
      }

      let errorMessage = 'Elokuvan hakeminen epäonnistui. Yritä uudelleen.'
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
        movie: null,
        loading: false,
        error: errorMessage,
      })
})
      
    return () => controller.abort()
  }, [id])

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

let reviewState = "";
if(reviews.length===0){
  reviewState = "Ei arvosteluja vielä";
}

//reviews

  let currentResult
  if (result.id === id) {
    currentResult = result
  } else {
    currentResult = { movie: null, loading: true, error: null }
  }
  const { movie, loading, error } = currentResult

  if (loading) {
    return <p className="movie-page-status" role="status">Ladataan elokuvaa...</p>
  } else if (error) {
    return <p className="movie-page-status" role="alert">{error}</p>
  } else if (!movie) {
    return null
  }

  let cast = []
  let crew = []
  if (movie.credits) {
    if (movie.credits.cast) {
      cast = movie.credits.cast
    }
    if (movie.credits.crew) {
      crew = movie.credits.crew
    }
  }

  if (showCredits) {
    return <CastAndCrew movie={movie} cast={cast} crew={crew} />
  }

  let poster
  if (movie.poster_path) {
    poster = (
      <img
        src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
        alt={`${movie.title} - juliste`}
        className="movie-detail-poster"
      />
    )
  } else {
    poster = <div className="movie-poster-placeholder">Julistetta ei saatavilla.</div>
  }

  let releaseYearText
  if (movie.release_date) {
    releaseYearText = <span className="movie-release-year">({movie.release_date.slice(0, 4)})</span>
  } else {
    releaseYearText = null
  }

  let ratingText = 'Not rated'
  if (movie.vote_count > 0) {
    if (Number.isFinite(movie.vote_average)) {
      ratingText = `${movie.vote_average.toFixed(1)}/10`
    }
  }

  let overview
  if (movie.overview) {
    overview = movie.overview
  } else {
    overview = 'Yleiskatsausta ei saatavilla'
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
    genreContent = <p>Genrejä ei saatavilla.</p>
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
    mainCastContent = <p>Näyttelijätietoja ei saatavilla.</p>
  }

  const listsQuery = new URLSearchParams({ movieId: String(movie.id), movieTitle: movie.title })

  return (
    <article className="movie-detail-page">
      <div className="movie-detail-layout">
        <div className="movie-poster-column">
          {poster}

          <div className="movie-lists-control">
            <Link
              to={`/lists?${listsQuery}`}
              className="movie-action movie-lists-button"
              aria-describedby="movie-lists-tooltip"
            >
              lists
            </Link>
            <span id="movie-lists-tooltip" role="tooltip" className="movie-lists-tooltip">
              appears in {listCount} lists
            </span>
          </div>
        </div>

        <section className="movie-overview" aria-labelledby="movie-title">
          <div className="movie-heading">
            <h1 id="movie-title">
              {movie.title}{' '}
              {releaseYearText}
            </h1>
            <div className="movie-rating" aria-label={`TMDB rating: ${ratingText}`}>
              <span className="movie-rating-label">TMDB</span>
              <strong>{ratingText}</strong>
            </div>
          </div>
          <p>{overview}</p>
        </section>

        <aside className="movie-genres" aria-labelledby="movie-genres-title">
          <h2 id="movie-genres-title">Genres</h2>
          {genreContent}
        </aside>
      </div>

      <section className="movie-main-cast" aria-labelledby="movie-cast-title">
        <h2 id="movie-cast-title">Pääosanesittäjät</h2>
        {mainCastContent}
        <Link className="movie-action movie-credits-button" to={`/movieownpage/${movie.id}/cast`}>
          Kaikki näyttelijät ja tuotantoryhmä
        </Link>
      </section>

      <section className="movie-reviews" aria-labelledby="movie-reviews-title">
        <h2 id="movie-reviews-title">Arvostelut
          <button type="button">
              <Link to={`/Reviews/${movie.id}`} className="nav-link">Luo arvostelu</Link>
          </button>
        </h2>
        <div>
          <ul >
            {reviews.map((review) => (
            <li className="movie-reviews-box" key={review.id}>

              <p value= {review.id} >{review.review_text}</p>
              <div>{[1,2,3,4,5].map((star) => 
              <span key={star} className={review.rating >= star ? "fa fa-star checked" : "fa fa-star"}></span>
              )}
              </div>

            </li>
           ))}</ul>

        </div>
        <p>{reviewState}</p>
      </section>
    </article>
  )
}
