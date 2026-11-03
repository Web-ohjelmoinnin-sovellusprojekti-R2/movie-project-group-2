import './Header.css'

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
      <h1>Tervetuloa sivustolle</h1>
      <h1>Docker Sample</h1>

      <div className="card">
        {loading && <p role="status">Ladataan elokuvia...</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && data.length === 0 && (
          <p>Elokuvia ei saatavilla.</p>
        )}

        {!loading && !error && data.length > 0 && (
          <ul>
            {data.map((movie) => (
              <li key={movie.id}>

                <MoviePoster movie={movie} />

              </li>
            ))}
          </ul>
        )}
      </div>
    </header>
  )
}
