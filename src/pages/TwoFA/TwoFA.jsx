import React from 'react'
import axios from "axios";
import { Routes, Route } from 'react-router'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next';
import "./TwoFA.css"
import { useEffect, useState } from "react";
 

// const [userCode, setUserCode] = useState({email:"", code:""});

export async default function TwoFA({ userEmail = "" }) {

  const [userCode, setUserCode] = useState({email: userEmail, code: ""});
  // const [email, setEmail] = useState()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(0)
  const [success, setSuccess] = useStete("");
    // setUserCode(...userCode, {email: userEmail, code: testinumero});

    const handleSubmit = async (e) => {


    if(sending === 1){return}
    setLoading(true)
    setError(null)

    try {
      const response = await axios.post(`${import.meta.env.VITE_API_URL}/api/2fa`, {email});

      console.log(response.status)

    } catch (err) {
        setError(err.response?.data?.error?.message || err.message)
    } finally {
        setLoading(false)
    }
  }

  const handleCheck = async (e) => {


    setLoading(true)
    setError(null)

    try {
      const response = await axios.post(`${import.meta.env.VITE_API_URL}/api/2fa-verification`, {email, code});

      console.log(response.status)
      if(response.status===200){
        setSuccess("Vahvistus onnistui!")
      }

    } catch (err) {
        setError(err.response?.data?.error?.message || err.message)
    } finally {
        setLoading(false)
    }
  }
// /api/2fa-verification
  return(
    <div>
      <h1>Sähköpostin vahvistus</h1>
      <button type="button" onClick={handleSubmit; setSending(1)}>Lähetä vahvistuskoodi</button>
      <form onSubmit={handleCheck}>
        <label for="quantity">Kirjoita vahvistuskoodisi sähköpostista:</label>
        <input type="number"/>
        <input type="submit"/>
      </form>
      {success}
    </div>
  )
}
