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
        className="films-poster"
        loading="lazy"
      />
    )
  }

  return (
    <span className="films-poster-placeholder">
      <span>{movie.title}</span>
      <span>{t('filter_films.noPoster')}</span>
    </span>
  )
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
    const[page, setPage] = useState(1)
    const yearsArray = [2026,2025,2024,2023,2022,2021,2020,2019,2018,2017,2016,2015,2014,2013,2012];
    const genresArray = [28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 10770, 53, 10752, 37];

    const appendUniqueMovies = (prev, incoming) => {
        const seen = new Set(prev.map((m) => m.id));
        return [...prev, ...incoming.filter((m) => !seen.has(m.id))];
    };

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


const handleFilters = async (targetPage = 1, replace = false) => {
        // event.preventDefault()

        setLoading(true)
        setError(null)

        
        try{
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/discover/movie?with_genres=${encodeURIComponent(genre)}&primary_release_year=${encodeURIComponent(year)}&sort_by=${encodeURIComponent(sort)}&page=${encodeURIComponent(targetPage)}&language=${tmdbLang}`)
            setMovies(prev => replace ? response.data : appendUniqueMovies(prev, response.data))
            console.log(response.data)
            console.log(genre)

    }   catch (err) {
            setError(err.response?.data?.error?.message || err.message)
        } finally {
            setLoading(false)
        }

    }


    const fetchMovie = async (targetPage = 1, replace = false) => {
        setLoading(true)
        setError(null)
        

        try {
        const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/movies/popular?page=${encodeURIComponent(targetPage)}&language=${tmdbLang}`)
        setMovies(prev => replace ? response.data : appendUniqueMovies(prev, response.data))
        console.log(response.data);
        

        } catch (err) {
        setError(err.response?.data?.error?.message || err.message)
        } finally {
        setLoading(false)
        }

}
    
    useEffect(() => {
        if(filters === 0){
            setPage(1)
            fetchMovie(1, true)
        }
    }, [filters, tmdbLang])


  return (
    <div>
      <div className="films-filters">
        <form className="films-search" onSubmit={handleSearch}>
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('filter_films.searchPlaceholder')}
            aria-label={t('filter_films.searchPlaceholder')}
          />
          <button type="submit" className="films-button">{t('filter_films.search')}</button>
        </form>

        <div className="films-filter-options">
          <select name="sortBy" aria-label={t('filter_films.placeholder')} value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="" disabled hidden>{t('filter_films.placeholder')}</option>
            <option value="popularity.desc">{t('filter_films.popularityDesc')}</option>
            <option value="revenue.desc">{t('filter_films.revenueDesc')}</option>
            <option value="primary_release_date.desc">{t('filter_films.releaseDateDesc')}</option>
            <option value="primary_release_date.asc">{t('filter_films.releaseDateAsc')}</option>
            <option value="vote_average.desc">{t('filter_films.voteAverageDesc')}</option>
          </select>
          <select name="genre" aria-label={t('filter_films.genre')} value={genre} onChange={(event) => setGenre(event.target.value)}>
            <option value="" disabled hidden>{t('filter_films.genre')}</option>
            {genresArray.map((id) => (
              <option key={id} value={id}>{t(`filter_films.genres.${id}`)}</option>
            ))}
          </select>
          <select name="year" aria-label={t('filter_films.year')} value={year} onChange={(event) => setYear(event.target.value)}>
            <option value="" disabled hidden>{t('filter_films.year')}</option>
            {yearsArray.map((year) => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
        </div>

        <div className="films-filter-actions">
          <button type="button" className="films-button" onClick={() => {
            setFilters(1);
            setPage(1);
            setAmount(18);
            handleFilters(1, true);
          }}>{t('filter_films.filter')}</button>
          <button type="button" className="films-button" onClick={() => {
            setFilters(0);
            setQuery('');
            setAmount(18);
            setYear('');
            setGenre('');
            setSort('');
            setPage(1);
            fetchMovie(1, true);
          }}>{t('filter_films.clearFilter')}</button>
        </div>
      </div>

      <div className="card films-results">
        {loading && movies.length === 0 && <p role="status">{t('filter_films.loading')}</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && movies.length === 0 && (
          <p>{t('filter_films.noMovies')}</p>
        )}

        {movies.length > 0 && (
          <ul className="films-movie-list" role="list">
            {movies.slice(0,amount).map((movie) => (
              <li key={movie.id}>

                <Link to={`/movieownpage/${movie.id}`}>
                  <MoviePoster movie={movie} />
                </Link>

              </li>
            ))}
          </ul>
        )}
        <button type="button" className="films-button films-load-more" disabled={loading} onClick={() => {
            const targetPage = page + 1;
            setPage(targetPage);
            setAmount(prev => prev + 18);
            if(filters === 1){
              handleFilters(targetPage, false);
            } else {
              fetchMovie(targetPage, false);
            }
        }} >{loading ? t('filter_films.loading') : t('filter_films.loadMore')}</button>
      </div>
    </div>
  )
}
