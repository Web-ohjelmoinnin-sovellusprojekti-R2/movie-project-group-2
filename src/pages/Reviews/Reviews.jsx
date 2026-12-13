import React from 'react'
import axios from "axios";
import { Routes, Route } from 'react-router'
import { Link } from 'react-router'
import "./Reviews.css"
import { useEffect, useState } from "react";
import { useParams } from 'react-router';
import { useNavigate } from "react-router";
import { useTranslation } from 'react-i18next';



export async function fetchMovieReviews(movieId) {

  try {
    const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/${movieId}/reviews`);
    console.log(response.data)
    return response.data;
  } catch (err) {
    console.error("Virhe arvostelujen haussa:", err);
    return [];
  }
}

export async function fetchOwnReviews() {

  try {
    const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/profile/reviews`, 
             {withCredentials: true});
    console.log(response.data)
    return response.data;
  } catch (err) {
    console.error("Virhe arvostelujen haussa:", err);
    return [];
  }
}


export async function deleteMovieReview(log_id) {

  try {
    const response = await axios.delete(`${import.meta.env.VITE_API_URL}/api/reviews/${log_id}`,
      {withCredentials: true});
    console.log(response.data)
    return true

  } catch (err) {
    console.error("Virhe arvostelun poistossa:", err);
    return [];
  }
}


export default function Reviews() {
  const { t } = useTranslation();
  const stars = [1,2,3,4,5];
  const { id } = useParams();
  const [movies, setMovies] = useState({})

  const [rating, setRating] = useState(0);
  const [review, setReview] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null)
  const [getReviews,setGetReviews] = useState([])
  const[reviewCreated, setReviewCreated] = useState("")
  const[reviewSucces, setReviewSuccess] = useState(false);  // onnistuiko lähettää se arvostelu
  const[privateReview,setPrivateReview] = useState(false)
  const [rewatch, setRewatch] = useState(false)


  const handleId = async (movies) => {
        // event.preventDefault()

        console.log("testi")
        setLoading(true)
        setError(null)


        try{
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/movie/${encodeURIComponent(id)}`)
            setMovies(response.data)
            console.log(response.data)


    }   catch (err) {
            setError(err.response?.data?.error?.message || err.message)
        } finally {
            setLoading(false)
        }
    };


    let poster

  if (movies.poster_path) {
    poster = (
      <img
        src={`https://image.tmdb.org/t/p/w500${movies.poster_path}`}
        alt={t('reviews.posterAlt', { title: movies.title })}
        className="movie-detail-poster"
      />
    )
  } else {
    poster = <div className="movie-poster-placeholder">{t('reviews.noPoster')}</div>
  }


useEffect(() => {
  handleId();
}, [id]);

useEffect(() => {
    if (id) {
      fetchMovieReviews(id).then(data => {
        setGetReviews(data);
      });
    }
  }, [id]);


  
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const response = await axios.post(`${import.meta.env.VITE_API_URL}/api/review`, {
        review, rating, id, privateReview, rewatch 
      }, {withCredentials: true});

      console.log(response.status)
      if(response.status === 201 || response.status === 200){
          setReviewSuccess(true);
          setTimeout(() => {navigate('/films');}, 1000); 

      }
      console.log('Arvostelu luotu!.');
      setReviewCreated(t('reviews.created'))

    } catch (err) {
      setError(err.message);
    }
  }

  let navigate = useNavigate();

  return (
    <div className="testi">
      {poster}
      <form onSubmit={handleSubmit}>

      <textarea type="text" id="review" name="w3review" rows="4" cols="50" placeholder={t('reviews.placeholder')} onChange={(e) => setReview(e.target.value)}>
      </textarea>
      <label className="review-checkbox-item" htmlFor="private">
        <input type="checkbox" id="private" name="private" checked={privateReview} onChange={(e) => setPrivateReview(e.target.checked)}/>
        <span>{t('reviews.private')}</span>
      </label>

      <label className="review-checkbox-item" htmlFor="rewatch">
        <input type="checkbox" id="rewatch" name="rewatch" checked={rewatch} onChange={(e) => setRewatch(e.target.checked)}/>
        <span>{t('reviews.rewatch')}</span>
      </label>
      
      <div className="star-rating">
        {/* <div>{stars.map((stars) => (
            <span className={rating >= {stars} ? "fa fa-star checked" : "fa fa-star"} type="button" onClick={() => setRating({stars})}></span>

           ))}</div> */}
        <span className={rating >= 1 ? "fa fa-star checked" : "fa fa-star"} type="button" onClick={() => setRating(1)}></span>
        <span className={rating >= 2 ? "fa fa-star checked" : "fa fa-star"} type="button" onClick={() => setRating(2)}></span>
        <span className={rating >= 3 ? "fa fa-star checked" : "fa fa-star"} type="button" onClick={() => setRating(3)}></span>
        <span className={rating >= 4 ? "fa fa-star checked" : "fa fa-star"} type="button" onClick={() => setRating(4)}></span>
        <span className={rating >= 5 ? "fa fa-star checked" : "fa fa-star"} type="button" onClick={() => setRating(5)}></span>
      </div>
      

      <div>
        {/* rating: {rating} review: {review} id:{id} */}
      <button className="cancel" onClick={() => navigate('/films')}>Peruuta</button>

      <button type="submit">{t('reviews.submit')}

      </button>
      <p>{reviewCreated}</p>
      </div>
      </form>
      
    </div>
  )
}