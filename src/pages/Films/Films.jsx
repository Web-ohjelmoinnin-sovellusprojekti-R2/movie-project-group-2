import React from 'react'
import axios from "axios";
import { Routes, Route } from 'react-router'
import "./Films.css"
//import Header from "../../components/Header/Header.jsx";
import { useEffect, useState } from "react";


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



export default function Films() {

    const [movies, setMovies] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [filters, setFilters] = useState(0)
    const [query, setQuery] = useState('')
    const [amount, setAmount] = useState(18) // tämä kertoo montako leffaa pitää ladata sivulle
    const [genre, setGenre] = useState('')


    const handleSearch = async (event) => {
        event.preventDefault();

        if(query === ''){
            console.log("query oli tyhjä")
            return;
        }

        setLoading(true)
        setError(null)


        try{
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/search?query=${encodeURIComponent(query)}`)
            setMovies(response.data)
            console.log(response.data)
            console.log(query)

    }   catch (err) {
            setError(err.response?.data?.error?.message || err.message)
        } finally {
            setLoading(false)
        }

         setFilters(1)
    }


const handleFilters = async (selectedGenre) => {
        // event.preventDefault()

        setLoading(true)
        setError(null)


        try{
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/discover/movie?with_genres=${encodeURIComponent(genre)}`)
            setMovies(response.data)
            console.log(response.data)
            console.log(genre)

    }   catch (err) {
            setError(err.response?.data?.error?.message || err.message)
        } finally {
            setLoading(false)
        }

         setFilters(1)
    }


    const fetchMovie = async () => {
        setLoading(true)
        setError(null)
        
        try {
        const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/movies/popular`)
        setMovies(response.data)
        console.log(response.data);
        

        } catch (err) {
        setError(err.response?.data?.error?.message || err.message)
        } finally {
        setLoading(false)
        }
}
    
    useEffect(() => {
        if(filters === 0){
            fetchMovie()
        }
    }, [filters])


  return (
    <div>
    <div className="topnav">

        <form onSubmit={handleSearch}>
            <input type="text" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Hae elokuvaa..."/>
            <button type="submit">Suodata</button>
            <button type="button" onClick = {() => {
                setFilters(0);
                setQuery('');
                setAmount(18);
                }}>tyhjennä suodatukset</button>
        </form>


        <select name="popular" id="menu">
            <option value="popular" disabled selected hidden>Suosittu</option>
            <option value="thisWeek">Tällä viikolla</option>
            <option value="thisMonth">Tässä kuussa</option>
            <option value="thisYear">Tänä vuonna</option>
            <option value="alltime">Kaikkien aikojen</option>
        </select>
        
        <select name="genre" id="menu" value = {genre} onChange={(e) => {
            // const newGenre = e.target.value;
            // setGenre(newGenre);
            // handleFilters(newGenre);
              setGenre(e.target.value);
                }}>
            <option value="genre" disabled selected hidden>Genre</option>
            <option value="28">Toiminta</option>
            <option value="27">Kauhu</option>
            <option value="35">Komedia</option>
            <option value="10749">Romanssi</option>
        </select>

        <select name="year" id="menu">
            <option value="year" disabled selected hidden>Vuosi</option>
            <option value="upComing">Tulossa</option>
            <option value="all">Kaikki</option>
            <option value="2000">2000s</option>
            <option value="alltime">1900s</option>
        </select>
        <button type = "button" onClick = {handleFilters}> suodatus2</button>

    </div>
        {/* <ul >
            {movies.map(movie => (
                <li key={movie.id}>{movie.title}</li>
            ))}       
        </ul> */}
        {/* <Routes>
        <Route
            path="/"
            element={<Header data={movies} loading={loading} error={error} />}
          /> 
          </Routes> */}

        <div className="card">
        {loading && <p role="status">Ladataan elokuvia...</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && movies.length === 0 && (
          <p>Elokuvia ei saatavilla.</p>
        )}

        {!loading && !error && movies.length > 0 && (
          <ul className="movie-list">
            {movies.slice(0,amount).map((movie) => (
              <li key={movie.id}>

                <MoviePoster movie={movie} />

              </li>
            ))}
          </ul>
        )}
        <button type="button" onClick= {() => {setAmount(amount+18)}} >Lisää</button>
      </div>
    </div>
  )
}
