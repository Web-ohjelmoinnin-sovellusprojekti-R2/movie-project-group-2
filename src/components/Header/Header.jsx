import './Header.css'
import { Link } from 'react-router'

function MoviePoster({ movie }) {
  if (movie.poster_path) {
    return (
      <img
        src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
        alt={`${movie.title} - juliste`}
        className="movie-poster"
        loading="lazy"
      />
    )
  } else {
    return <p>Julistetta ei saatavilla.</p>
  }
}

export default function Header({ data = [], loading, error }) {
  return (
    <header>

      <div className="card">
        <div className="movie-heading">
          <p className="popularMoviesText">Suositut elokuvat</p>
          <p className="moreMoviesText"><Link to="/films">Lisää</Link></p>
        </div>

        {loading && <p role="status">Ladataan elokuvia...</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && data.length === 0 && (
          <p>Elokuvia ei saatavilla.</p>
        )}

        {!loading && !error && data.length > 0 && (
          <ul className="movie-list">
            {data.slice(0,6).map((movie) => (
              <li key={movie.id}>

                <Link to={`/movieownpage/${movie.id}`}> <MoviePoster movie={movie} /> </Link>

              </li>
            ))}
          </ul>
        )}

        
      </div>
    </header>
  )
}
