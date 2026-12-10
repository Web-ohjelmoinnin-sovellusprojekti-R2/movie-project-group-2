import './Header.css'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { RecentLists } from '../../pages/Lists/Lists'
import RecentReviews from './RecentReviews'

function MoviePoster({ movie }) {
  const { t } = useTranslation()
  if (movie.poster_path) {
    return (
      <img
        src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
        alt={t('header.posterAlt', { title: movie.title })}
        className="home-movies__poster"
        loading="lazy"
      />
    )
  }

  return (
    <span className="home-movies__placeholder">
      <span>{movie.title}</span>
      <span>{t('header.noPoster')}</span>
    </span>
  )
}

export default function Header() {
  const { t, i18n } = useTranslation()
  const [result, setResult] = useState(null)
  let language = 'fi-FI'
  if (i18n.resolvedLanguage === 'en') {
    language = 'en-US'
  }

  const loading = result?.language !== language
  let data = []
  let error = null
  if (!loading) {
    data = result.data
    error = result.error
  }

  useEffect(() => {
    const controller = new AbortController()

    axios.get(`${import.meta.env.VITE_API_URL}/api/movies/popular`, {
      params: { page: 1, language },
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setResult({ language, data, error: null })
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setResult({ language, data: [], error: err.response?.data?.error?.message || err.message })
        }
      })

    return () => controller.abort()
  }, [language])

  return (
    <header className="home-movies">
      <div className="card">
        <div className="home-movies__heading">
          <h1>{t('header.popularMovies')}</h1>
          <Link to="/films" className="home-movies__more">{t('header.more')}</Link>
        </div>

        {loading && <p role="status">{t('header.loading')}</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && data.length === 0 && (
          <p>{t('header.noMovies')}</p>
        )}

        {!loading && !error && data.length > 0 && (
          <ul className="home-movies__list" role="list">
            {data.slice(0, 6).map((movie) => (
              <li key={movie.id}>
                <Link to={`/movieownpage/${movie.id}`}>
                  <MoviePoster movie={movie} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <RecentLists />
      <RecentReviews />
    </header>
  )
}
