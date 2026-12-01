import React from 'react'
import axios from "axios";
import { Routes, Route } from 'react-router'
import { Link } from 'react-router'
import "./ReviewsButton.css"
import { useEffect, useState } from "react";
import { useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useNavigate } from "react-router";



function MovieDetails({ movie }) {
  const { t } = useTranslation();

  return (
    <>
      {movie.poster_path ? (
        <img
          className="new-list-result-poster"
          src={`https://image.tmdb.org/t/p/w185${movie.poster_path}`}
          alt={t('newList.posterAlt', { title: movie.title })}
          loading="lazy"
        />
      ) : (
        <div className="new-list-result-poster new-list-result-no-poster" aria-hidden="true">
          {/* {t('newList.noPoster')} */}
        </div>
      )}
      <div className="new-list-result-details">
        <span className="new-list-result-title">{movie.title}</span>
        {movie.release_date && <span>{movie.release_date.slice(0, 4)}</span>}
      </div>
    </>
  );
}
export default function ReviewsButton() {
  const { t } = useTranslation();
  const [movies, setMovies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filters, setFilters] = useState(0)
  const [query, setQuery] = useState('')
  // const [movieId, setMovieId] = useState()
  let navigate = useNavigate();

  const handleSearchMovies = async (event) => {
        event.preventDefault();
        console.log("testi")
        if(query === ''){
            console.log("query oli tyhjä")
            return;
        }

        setLoading(true)
        setError(null)


        try{
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/search?query=${encodeURIComponent(query)}&language=fi`)
            setMovies(response.data)
            console.log(response.data)
            console.log(query)

    }   catch (err) {
            setError(err.response?.data?.error?.message || err.message)
        } finally {
            setLoading(false)
        }

      }



  return (
    <div className="reviews-page"> 
      <form className="reviews-search-form" onSubmit={handleSearchMovies}>
            <input type="text" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('reviews.searchPlaceholder')}/>
            <button type="submit">{t('reviews.search')}</button>
            <button type="button" onClick={() => {
              setQuery('');
              setMovies([]);
            }}>{t('reviews.clearSearch')}</button>
      </form>

      <ul className="reviews-result-list">
                {movies.map((movie) => {

                  return (
                    <li key={movie.id} className="reviews-result">
                      <MovieDetails movie={movie} />
                      <button
                        type="button"
                        className="reviews-action-button"
                        onClick={() => navigate(`/reviews/${movie.id}`)}
                      >
                        {t('reviews.rateButton')}
                      </button>
                    </li>
                  );
                })}
              </ul>
      </div>
  )
}
