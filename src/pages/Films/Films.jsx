import React from 'react'
import axios from "axios";
import { Routes, Route } from 'react-router'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next';
import "./Films.css"
//import Header from "../../components/Header/Header.jsx";
import { useEffect, useState } from "react";


function MoviePoster({ movie }) {
  const {t} = useTranslation();
  if (movie.poster_path) {
    return (
      <img
        src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
        alt={t('filter_films.posterAlt', { title: movie.title })}
        className="movie-poster"
        loading="lazy"
      />
    )
  } else {
    return <p>{t('filter_films.noPoster')}</p>
  }
}

export default function Films() {
    const {t, i18n} = useTranslation();
    const tmdbLang = i18n.resolvedLanguage === 'en' ? 'en-US' : 'fi-FI';
    const [movies, setMovies] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [filters, setFilters] = useState(0)
    const [query, setQuery] = useState('')
    const [amount, setAmount] = useState(18) // tämä kertoo montako leffaa pitää ladata sivulle
    const [genre, setGenre] = useState('')
    const [year, setYear] = useState('')
    const[sort, setSort] = useState('') // millä sorttauksella järjestetään leffat
    const[page, setPage] = useState(0)  // tämä vielä työnalla
    const yearsArray = [2026,2025,2024,2023,2022,2021,2020,2019,2018,2017,2016,2015,2014,2013,2012];
    const genresArray = [28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 10770, 53, 10752, 37];
    let nextPage = page +1;

    const handleSearch = async (event) => {
        event.preventDefault();

        if(query === ''){
            console.log("query oli tyhjä")
            return;
        }

        setLoading(true)
        setError(null)


        try{
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/search?query=${encodeURIComponent(query)}&language=${tmdbLang}`)
            setMovies(response.data)
            console.log(response.data)
            console.log(query)

    }   catch (err) {
            setError(err.response?.data?.error?.message || err.message)
        } finally {
            setLoading(false)
        }

      }


const handleFilters = async (selectedGenre, selectedYear) => {
        // event.preventDefault()

        setLoading(true)
        setError(null)

        
        try{
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/discover/movie?with_genres=${encodeURIComponent(genre)}&primary_release_year=${encodeURIComponent(year)}&sort_by=${encodeURIComponent(sort)}&page=${encodeURIComponent(nextPage)}&language=${tmdbLang}`)
            // setMovies(response.data)
            setMovies(movies => [...movies, ...response.data])
            console.log(response.data)
            console.log(genre)

    }   catch (err) {
            setError(err.response?.data?.error?.message || err.message)
        } finally {
            setLoading(false)
        }

    }


    const fetchMovie = async () => {
        setLoading(true)
        setError(null)
        

        try {
        const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/movies/popular?page=${encodeURIComponent(nextPage)}&language=${tmdbLang}`)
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
    }, [filters, tmdbLang])


  return (
    <div>
    <div className="topnav">
        <form onSubmit={handleSearch}>
            <input type="text" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('filter_films.searchPlaceholder')}/>
            <button type="submit">{t('filter_films.search')}</button>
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
            <option value="" disabled selected hidden>{t('filter_films.placeholder')}</option>
            <option value="popularity.desc">{t('filter_films.popularityDesc')}</option>
            <option value="revenue.desc">{t('filter_films.revenueDesc')}</option>
            <option value="primary_release_date.desc">{t('filter_films.releaseDateDesc')}</option>
            <option value="primary_release_date.asc">{t('filter_films.releaseDateAsc')}</option>
            <option value="vote_average.desc">{t('filter_films.voteAverageDesc')}</option>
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
            <option value="" disabled selected hidden>{t('filter_films.genre')}</option>
            {genresArray.map((id) => (
            <option key= {id} value={id}>{t(`filter_films.genres.${id}`)}</option>
           ))}

        </select>



        <select name="year" id="menu" value = {year} onChange={(e) => {
              setYear(e.target.value);
        }}>
            <option value="" disabled selected hidden>{t('filter_films.year')}</option>
           {yearsArray.map((years) => (
            <option key={years} value= {years} >{years}</option>
           ))}

        </select>


        {/* <button type = "button" onClick = {handleFilters}> suodatus2</button> */}
        <button type = "button" onClick = {() => {
                setMovies([]);
                handleFilters();
                setFilters(1);
                }}>{t('filter_films.filter')}</button>
        <button type="button" onClick = {() => {
                setFilters(0);
                setQuery('');
                setAmount(18);
                setYear('');
                setGenre('');
                setSort('');
                setPage(0);
                setMovies([]);
                fetchMovie();
                }}>{t('filter_films.clearFilter')}</button>


    </div>

        <div className="card">
        {loading && <p role="status">{t('filter_films.loading')}</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && movies.length === 0 && (
          <p>{t('filter_films.noMovies')}</p>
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
            setPage(nextPage); // tämä vielä työnalla
            setAmount(amount+18);
            if(filters === 1){
            handleFilters();}
            else{
              fetchMovie();
            }
            console.log(movies);

 
        }} >{t('filter_films.loadMore')}</button>
      </div>
    </div>
  )
}
