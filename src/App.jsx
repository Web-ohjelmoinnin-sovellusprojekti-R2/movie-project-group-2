import { useState, useEffect } from 'react'
import axios from 'axios'
import './App.css'

function App() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchData = async () => {
    setLoading(true)
    setError(null)
    
    try {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/movies/popular`)
      setData(response.data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  return (
    <>
      <h1>Tervetuloa sivustolle</h1>
      <h1>Docker Sample</h1>
      <div className="card">
        {loading && <p>Loading...</p>}
        
        {data && (
          <div style={{ marginTop: '20px', padding: '10px', background: '#f0f0f0' }}>
            <h3>Data from Backend:</h3>
            <ul style={{ textAlign: 'left', margin: '10px 0' }}>
              { data.map((movie) => (
                <li key={movie.id}>
                  <h3>{movie.title}</h3>

                  {movie.poster_path ? (
                  <img
                    src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                    alt={`¤{movie.title} - juliste`}
                    className="movie-poster"
                    loading="lazy"
                  />
                  ) : (
                    <p>Julistetta ei saatavilla</p>
                  )}

                  <p>{movie.release_date}</p>
                  <p>{movie.overview?.trim() || 'Kuvausta ei saatavilla'}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
        
        {error && (
          <div style={{ marginTop: '20px', padding: '10px', background: '#ffebee', color: 'red' }}>
            <h3>Error:</h3>
            <p>{error}</p>
          </div>
        )}
      </div>
    </>
  )
}

export default App
