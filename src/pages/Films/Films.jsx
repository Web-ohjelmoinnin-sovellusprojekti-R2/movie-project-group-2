import React from 'react'
import axios from "axios";
import { Routes, Route } from 'react-router'
import { Link } from 'react-router'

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
    const [year, setYear] = useState(0)
    const[sort, setSort] = useState('') // millä sorttauksella järjestetään leffat
    const[page, setPage] = useState(1)  // tämä vielä työnalla
    const yearsArray = [2026,2025,2024,2023,2022,2021,2020,2019,2018,2017,2016,2015,2014,2013,2012];
    const genresArray = {
  "genres": [
    {
      "id": 28,
      "name": "Toiminta"
    },
    {
      "id": 12,
      "name": "Seikkailu"
    },
    {
      "id": 16,
      "name": "Animaatio"
    },
    {
      "id": 35,
      "name": "Komedia"
    },
    {
      "id": 80,
      "name": "Rikos"
    },
    {
      "id": 99,
      "name": "Dokumentti"
    },
    {
      "id": 18,
      "name": "Draama"
    },
    {
      "id": 10751,
      "name": "Perhe"
    },
    {
      "id": 14,
      "name": "Fantasia"
    },
    {
      "id": 36,
      "name": "Historia"
    },
    {
      "id": 27,
      "name": "Kauhu"
    },
    {
      "id": 10402,
      "name": "Musiikki"
    },
    {
      "id": 9648,
      "name": "Mysteeri"
    },
    {
      "id": 10749,
      "name": "Romanssi"
    },
    {
      "id": 878,
      "name": "Science fiction"
    },
    {
      "id": 10770,
      "name": "TV Movie"
    },
    {
      "id": 53,
      "name": "Trilleri"
    },
    {
      "id": 10752,
      "name": "Sota"
    },
    {
      "id": 37,
      "name": "Lännenelokuva"
    }
  ]
}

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


const handleFilters = async (selectedGenre, selectedYear) => {
        // event.preventDefault()

        setLoading(true)
        setError(null)


        try{
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/discover/movie?with_genres=${encodeURIComponent(genre)}&primary_release_year=${encodeURIComponent(year)}&sort_by=${encodeURIComponent(sort)}&page=${encodeURIComponent(page)}`)
            // setMovies(response.data)
            setMovies(movies => [...movies, ...response.data])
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
        const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/movies/popular?page=${encodeURIComponent(page)}`)
        setMovies(movies => [...movies, ...response.data])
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
            <button type="submit">Hae</button>
            {/* <button type="button" onClick = {() => {
                setFilters(0);
                setQuery('');
                setAmount(18);
                setYear(0);
                setGenre('');
                setSort('');
                }}>tyhjennä suodatukset</button> */}
        </form>


        <select name="sortBy" id="menu" value = {sort} onChange={(e) => {
              setSort(e.target.value);
                }}>
            <option value="popular" disabled selected hidden>järjestys</option>
            <option value="popularity.desc">Suosituimmat</option>
            <option value="revenue.desc">Tuottavimmat</option>
            <option value="primary_release_date.desc">Uusimmasta vanhimpaan</option>
            <option value="primary_release_date.asc">Vanhimmasta uusimpaan</option>
            <option value="vote_average.desc">Arvostetuimmat</option>
        </select>

        
        {/* <select name="genre" id="menu" value = {genre} onChange={(e) => {
              setGenre(e.target.value);
                }}>
            <option value="" disabled selected hidden>Genre</option>
            <option value="28">Toiminta</option>
            <option value="27">Kauhu</option>
            <option value="35">Komedia</option>
            <option value="10749">Romanssi</option>
        </select> */}

        <select name="genre" id="menu" value = {genre} onChange={(e) => {
              setGenre(e.target.value);
                }}>
            <option value="" disabled selected hidden>Genre</option>
            <div>{genresArray.genres.map((genres) => (
            <option value= {genres.id} >{genres.name}</option>
           ))}</div>

        </select>



        <select name="year" id="menu" value = {year} onChange={(e) => {
              setYear(e.target.value);
        }}>
            <option value="" disabled selected hidden>Vuosi</option>
           <div>{yearsArray.map((years) => (
            <option value= {years} >{years}</option>
           ))}</div>

        </select>


        {/* <button type = "button" onClick = {handleFilters}> suodatus2</button> */}
        <button type = "button" onClick = {() => {
                setMovies([]);
                handleFilters();
                }}> Suodata filttereillä</button>
        <button type="button" onClick = {() => {
                setFilters(0);
                setQuery('');
                setAmount(18);
                setYear(0);
                setGenre('');
                setSort('');
                }}>tyhjennä suodatukset</button>


    </div>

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

                <Link to={`/movieownpage/${movie.id}`}>
                  <MoviePoster movie={movie} />
                </Link>

              </li>
            ))}
          </ul>
        )}
        <button type="button" onClick= {() => {
            setAmount(amount+18);
            setPage(page+1); // tämä vielä työnalla
            handleFilters();

        }} >Lisää</button>
      </div>
    </div>
  )
}
