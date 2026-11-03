import React from 'react'
import "./Films.css"

export default function Films() {
  return (
    <div className="topnav">
        <input type="text" placeholder="Hae elokuvaa..."/>
        <button type="button">Suodata</button>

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
  )
}
