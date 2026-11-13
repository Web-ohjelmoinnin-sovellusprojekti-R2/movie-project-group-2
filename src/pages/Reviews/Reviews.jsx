import React from 'react'
import axios from "axios";
import { Routes, Route } from 'react-router'
import { Link } from 'react-router'
import "./Reviews.css"
import { useEffect, useState } from "react";

export default function Reviews() {
  return (
    <div>Reviews
      <p>
        Sinulla ei ole vielä arvosteluja.{' '}
        <button
          type="button"
          // className="groups-link"
          // onClick={() => setTab('search')}
        >
          Luo arvostelu
        </button>
      </p>
      <textarea id="review" name="w3review" rows="4" cols="50" placeholder="kirjoita arvostelu...">
      </textarea>

      <div className="rating-preview">
        <p> ☆☆☆☆☆</p>
      </div>

    </div>
  )
}
