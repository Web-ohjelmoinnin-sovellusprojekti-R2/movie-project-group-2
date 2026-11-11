import { useEffect, useLayoutEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import axios from 'axios'
import { getFinnishDepartment, getPersonAge, getPersonMovies } from './personDetails.js'
import './personOwnPage.css'

function MoviePosterCard({ movie }) {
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
        alt={`${movie.title} - juliste`}
        loading="lazy"
        onError={() => setImageFailed(true)}
      />
    )
  } else {
    poster = (
      <div className="person-movie-poster person-movie-placeholder">
        <span>{movie.title}<br />Julistetta ei saatavilla.</span>
      </div>
    )
  }

  let roleText
  if (movie.roles.length > 0) {
    roleText = movie.roles.join(', ')
  } else {
    roleText = 'Roolia ei saatavilla.'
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
  if (movies.length === 0) {
    return <p>Elokuvatietoja ei saatavilla.</p>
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
  return (
    <article className="person-detail-page person-movies-page">
      <Link className="person-back-link" to={`/personownpage/${person.id}`}>← {person.name}</Link>
      <h1>{person.name} – kaikki elokuvat ({movies.length})</h1>
      <p className="person-movies-description">Suosituimmat ensin</p>
      <MoviePosters movies={movies} showAll />
    </article>
  )
}

export default function PersonOwnPage({ showMovies = false }) {
  const { id } = useParams()
  const [result, setResult] = useState({ id: null, person: null, loading: true, error: null })
  const [failedImage, setFailedImage] = useState(null)

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [id, showMovies])

  useEffect(() => {
    const controller = new AbortController()

    axios.get(`${import.meta.env.VITE_API_URL}/api/people/${encodeURIComponent(id)}`, {
      signal: controller.signal,
    }).then(({ data }) => {
      setResult({ id, person: data, loading: false, error: null })
    }).catch(error => {
      if (controller.signal.aborted) {
        return
      }

      let errorMessage = 'Henkilön hakeminen epäonnistui. Yritä uudelleen.'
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
        person: null,
        loading: false,
        error: errorMessage,
      })
    })

    return () => controller.abort()
  }, [id])

  let currentResult
  if (result.id === id) {
    currentResult = result
  } else {
    currentResult = { person: null, loading: true, error: null }
  }
  const { person, loading, error } = currentResult

  if (loading) {
    return <p className="person-page-status" role="status">Ladataan henkilöä...</p>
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
        Kaikki elokuvat ({movies.length})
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
    portrait = <div className="person-portrait-placeholder">Kuvaa ei saatavilla.</div>
  }

  let biography
  if (person.biography) {
    biography = person.biography
  } else {
    biography = 'Elämäkertaa ei saatavilla suomeksi.'
  }

  const department = getFinnishDepartment(person.known_for_department)

  let birthday
  if (person.birthday) {
    birthday = person.birthday
  } else {
    birthday = 'Ei tiedossa.'
  }

  const age = getPersonAge(person.birthday, person.deathday)
  let ageContent
  if (age !== null) {
    let ageText
    if (person.deathday) {
      ageText = `(${age} vuotta kuollessaan)`
    } else if (age === 1) {
      ageText = '(1 vuoden vanha)'
    } else {
      ageText = `(${age} vuotta vanha)`
    }
    ageContent = <span className="person-age">{ageText}</span>
  } else {
    ageContent = null
  }

  let placeOfBirth
  if (person.place_of_birth) {
    placeOfBirth = person.place_of_birth
  } else {
    placeOfBirth = 'Ei tiedossa.'
  }

  let deathdayContent
  if (person.deathday) {
    deathdayContent = (
      <div>
        <dt>Kuolinpäivä</dt>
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
          <h2>Elämäkerta</h2>
          <p>{biography}</p>
        </section>

        <aside className="person-details" aria-labelledby="person-details-title">
          <h2 id="person-details-title">Henkilötiedot</h2>
          <dl className="person-facts">
            <div>
              <dt>Osasto</dt>
              <dd>{department}</dd>
            </div>
            <div>
              <dt>Syntymäpäivä</dt>
              <dd>{birthday} {ageContent}</dd>
            </div>
            <div>
              <dt>Syntymäpaikka</dt>
              <dd>{placeOfBirth}</dd>
            </div>
            {deathdayContent}
          </dl>
        </aside>
      </div>

      <section className="person-movies" aria-labelledby="person-movies-title">
        <h2 id="person-movies-title">Elokuvat</h2>
        <MoviePosters movies={previewMovies} />
        {allMoviesLink}
      </section>
    </article>
  )
}
