import React from 'react'
import axios from "axios";
import { Routes, Route } from 'react-router'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next';
import "./TwoFA.css"
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useLocation } from "react-router"

 

// const [userCode, setUserCode] = useState({email:"", code:""});

export default function TwoFA({ userEmail = "" }) {
  const { t } = useTranslation();
  const {state} = useLocation();
  const [userCode, setUserCode] = useState("");
  const [email, setEmail] = useState(state?.email)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(0)
  const [success, setSuccess] = useState("");
  const navigate = useNavigate();
    // setUserCode(...userCode, {email: userEmail, code: testinumero});

    const handleSubmit = async (e) => {


    // if(sending === 1){return}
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
    e.preventDefault()

    setLoading(true)
    setError(null)

    try {
      const response = await axios.post(`${import.meta.env.VITE_API_URL}/api/2fa-verification`, {email, userCode});

      console.log(response.status)
      if(response.status===200){
        setSuccess(t('twoFA.success'))

        navigate('/login', {
        state: {
          message: 'register.registered'
          }
        });
      }

    } catch (err) {
        setError(err.response?.data?.error?.message || err.message)
    } finally {
        setLoading(false)
    }
  }
// /api/2fa-verification
  return(
    <div className="twofa-container">
      <h1>{t('twoFA.title')}</h1>
      {/* <input type="text" className="twofa-form" onChange={(e) => {setUserCode(e.target.value)}}/> */}
      <button type="button" className="twofa-send-btn" onClick={() => {handleSubmit(); setSending(1);}}>{t('twoFA.sendCode')}</button>
      <form onSubmit={handleCheck} className="twofa-form">
        <label>{t('twoFA.codeLabel')}</label>
        <input type="text" onChange={(e) => {setUserCode(e.target.value)}}/>
        <input type="submit" value={t('twoFA.submit')} />
        {error}
      </form>
      {success}
    </div>
  )
}
