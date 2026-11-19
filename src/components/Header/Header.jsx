import './Header.css'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'

function MoviePoster({ movie }) {
  const { t } = useTranslation()
  if (movie.poster_path) {
    return (
      <img
        src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
        alt={t('header.posterAlt', { title: movie.title })}
        className="movie-poster"
        loading="lazy"
      />
    )
  } else {
    return <p>{t('header.noPoster')}</p>
  }
}

export default function Header({ data = [], loading, error }) {
  const { t } = useTranslation()

  return (
    <header>
      <div className="card">
        <div className="movie-heading">
          <p className="popularMoviesText">{t('header.popularMovies')}</p>
          <p className="moreMoviesText"><Link to="/films">{t('header.more')}</Link></p>
        </div>

        {loading && <p role="status">{t('header.loading')}</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && data.length === 0 && (
          <p>{t('header.noMovies')}</p>
        )}

        {!loading && !error && data.length > 0 && (
          <ul className="movie-list">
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
    </header>
  )
}