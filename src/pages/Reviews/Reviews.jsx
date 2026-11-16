import React from 'react'
import axios from "axios";
import { Routes, Route } from 'react-router'
import { Link } from 'react-router'
import "./Reviews.css"
import { useEffect, useState } from "react";

export default function Reviews() {

  const [rating, setRating] = useState(0);
  const [review, setReview] = useState("");


  return (
    <div className="testi">
      {/* <p>
        Sinulla ei ole vielä arvosteluja.{' '}
        <button
          type="button"
          // className="groups-link"
          // onClick={() => setTab('search')}
        >
          Luo arvostelu
        </button>
      </p> */}
      <textarea type="text" id="review" name="w3review" rows="4" cols="50" placeholder="kirjoita arvostelu..." onChange={(e) => setReview(e.target.value)}>
      </textarea>

      <div className="star-rating">
        <span className={rating >= 1 ? "fa fa-star checked" : "fa fa-star"} type="button" onClick={() => setRating(1)}></span>
        <span className={rating >= 2 ? "fa fa-star checked" : "fa fa-star"} type="button" onClick={() => setRating(2)}></span>
        <span className={rating >= 3 ? "fa fa-star checked" : "fa fa-star"} type="button" onClick={() => setRating(3)}></span>
        <span className={rating >= 4 ? "fa fa-star checked" : "fa fa-star"} type="button" onClick={() => setRating(4)}></span>
        <span className={rating >= 5 ? "fa fa-star checked" : "fa fa-star"} type="button" onClick={() => setRating(5)}></span>
      </div>

      <div>rating: {rating} review: {review}

      <button>lähetä</button>
      </div>
      
    </div>
  )
}
