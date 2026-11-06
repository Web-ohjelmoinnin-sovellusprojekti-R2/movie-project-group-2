import { useParams } from 'react-router'
import "./movieOwnPage.css";

function movieOverviewText({ movie }) {
    if (movie.overview) {
        return (
            <p> Yleiskatsaus: {movie.overview} </p>
        )
    } 
    else {
        return <p>Yleiskatsausta ei saatavilla.</p>
    }

}

export default function MovieOwnPage({ data = [], loading, error }) {
  const { id } = useParams()
  const movie = data.find(movie => String(movie.id) === id)

  return (
    <div>
      {loading && <p role="status">Ladataan elokuvaa...</p>}

      {error && <p role="alert">{error}</p>}

      {!loading && !error && !movie && (
        <p>Elokuvaa ei löytynyt suosituista elokuvista.</p>
      )}

      {!loading && !error && movie && (
        <>
          <p>Elokuvan ID: {id}</p>
          <p>Elokuvan nimi: {movie.title}</p>
          {movieOverviewText({ movie })}
        </>
      )}
    </div>
  )
}
