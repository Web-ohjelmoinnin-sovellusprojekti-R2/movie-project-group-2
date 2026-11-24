import React from 'react'
import axios from "axios";
import { Routes, Route } from 'react-router'
import { Link } from 'react-router'
import "./Reviews.css"
import { useEffect, useState } from "react";
import { useParams } from 'react-router';
import { useNavigate } from "react-router";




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


export default function Reviews() {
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
    }


    let poster

  if (movies.poster_path) {
    poster = (
      <img
        src={`https://image.tmdb.org/t/p/w500${movies.poster_path}`}
        alt={`${movies.title} - juliste`}
        className="movie-detail-poster"
      />
    )
  } else {
    poster = <div className="movie-poster-placeholder">Julistetta ei saatavilla.</div>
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
        review, rating, id 
      }, {withCredentials: true});

      console.log(response.status)
      if(response.status === 201 || response.status === 200){
          setReviewSuccess(true);
          setTimeout(() => {navigate(-1);}, 1000); 

      }
      console.log('Arvostelu luotu!.');
      setReviewCreated("Arvostelu luotu!.")

    } catch (err) {
      setError(err.message);
    }
  }

  let navigate = useNavigate();

  return (
    <div className="testi">
      <form onSubmit={handleSubmit}>

      <textarea type="text" id="review" name="w3review" rows="4" cols="50" placeholder="kirjoita arvostelu..." onChange={(e) => setReview(e.target.value)}>
      </textarea>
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
      {poster}

      <div>
        {/* rating: {rating} review: {review} id:{id} */}

      <button type="submit">lähetä

      </button>
      <p>{reviewCreated}</p>
      </div>
      </form>
      
    </div>
  )
}