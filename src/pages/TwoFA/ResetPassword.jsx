import React from 'react'
import axios from "axios";
import { Routes, Route } from 'react-router'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next';
import "./ResetPassword.css"
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useLocation } from "react-router"

 

// const [userCode, setUserCode] = useState({email:"", code:""});

export default function resetPassword() {
  const { t } = useTranslation();
  const {state} = useLocation();
  const [step, setStep] = useState(1);
  const [userCode, setUserCode] = useState("");
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(0)
  const [success, setSuccess] = useState("");
  const [password, setPassword] = useState('');
  const [retypedPassword, setRetypedPassword] = useState('');
  const navigate = useNavigate();
  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());


    const handleSubmit = async (e) => {

    e?.preventDefault();
    setLoading(true)
    setError(null)
    
    if (!isValidEmail(email)) {
      setError('invalidEmail');
      setLoading(false)
      return;
    }

    try {
      const response = await axios.post(`${import.meta.env.VITE_API_URL}/api/reset-password`, {email});
      setStep(2);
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

     if (!email.trim() || !password || !userCode) {
      setError('emptyFields');
      return;
    }

    if(typeof password !== "string" || password.length < 8 || password.length > 128){
      setError('Password has to be between 8-128 characters')
      return;
    }

    if(password !== retypedPassword){
      setError("Password mismatch")
      return
    }
    try {
      const response = await axios.post(`${import.meta.env.VITE_API_URL}/api/reset-verification`, {email, userCode, password});
    
      console.log(response.status)
      if(response.status===200){
        setSuccess(t('resetPassword.success'))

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

  return(
    <div className="twofa-container">
      <h1>{t('resetPassword.title')}</h1>
      {step === 1 ? (
      <form className="twofa-form">
        <input type="text" className="twofa-form" onChange={(e) => {setEmail(e.target.value)}} placeholder={t('resetPassword.emailPlaceholder')}/>
        <button type="button" className="twofa-send-btn" onClick={() => {handleSubmit(); setSending(1);}}>{t('resetPassword.sendCode')}</button>
        {error && <p role="alert">{t(`resetPassword.errors.${error}`, { defaultValue: error })}</p>}
      </form>
      ) : (
        <>
      <form onSubmit={handleCheck} className="twofa-form">
        <label>{t('resetPassword.codeLabel')}</label>
        <input type="text" onChange={(e) => {setUserCode(e.target.value)}}/>
        <label>{t('resetPassword.newPasswordLabel')}</label>
        <input type="text" onChange={(e) => {setPassword(e.target.value)}} placeholder={t('resetPassword.newPasswordPlaceholder')}/>
        <input type="text" onChange={(e) => {setRetypedPassword(e.target.value)}} placeholder={t('resetPassword.confirmPasswordPlaceholder')}/>

        <input type="submit" value={t('resetPassword.submit')}/>
        {error && <p role="alert">{t(`resetPassword.errors.${error}`, { defaultValue: error })}</p>}
      </form>
      {success}
      </>
      )}
    </div>
  )
}
