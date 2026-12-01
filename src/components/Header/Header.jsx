import './Header.css'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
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

export default function Header({ data = [], loading, error }) {
  const { t } = useTranslation()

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
