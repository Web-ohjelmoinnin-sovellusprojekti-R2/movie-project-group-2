import React from 'react'
import axios from "axios";
import "./Films.css"
import { useEffect, useState } from "react";



export default function Films() {

    const [movies, setMovies] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [filters, setFilters] = useState(0)
    const [query, setQuery] = useState('')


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
                setQuery('');}}>tyhjennä suodatukset</button>
        </form>

        <select name="popular" id="menu">
            <option value="popular" disabled selected hidden>Suosittu</option>
            <option value="thisWeek">Tällä viikolla</option>
            <option value="thisMonth">Tässä kuussa</option>
            <option value="thisYear">Tänä vuonna</option>
            <option value="alltime">Kaikkien aikojen</option>
        </select>
        
        <select name="genre" id="menu">
            <option value="genre" disabled selected hidden>Genre</option>
            <option value="action">Toiminta</option>
            <option value="horror">Kauhu</option>
            <option value="comedy">Komedia</option>
            <option value="romance">Romanssi</option>
        </select>

        <select name="year" id="menu">
            <option value="year" disabled selected hidden>Vuosi</option>
            <option value="upComing">Tulossa</option>
            <option value="all">Kaikki</option>
            <option value="2000">2000s</option>
            <option value="alltime">1900s</option>
        </select>

    </div>
        <ul >
            {movies.map(movie => (
                <li key={movie.id}>{movie.title}</li>
            ))}       
        </ul>
    </div>
  )
}
