import "./CrtAccount.css"
import React from 'react'
import { useState } from 'react'; 
import { Link } from 'react-router';
import { api } from "../../api";

export default function CrtAccount() {
  const [email, setEmail] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    
    try {
      await api('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, nickname, password })
      });
      setNotice('Tili luotu. Siirry kirjautumaan.');
      setEmail('');
      setNickname('');
      setPassword('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="register-container">
      <h2 className="register-title">Rekisteröidy</h2>
      <form onSubmit={handleSubmit} className="register-form"> 
        <div className="form-group">
          <label>Sähköposti</label>
          <input
            type="email"
            className="form-input"
            placeholder="esimerkki@mail.com"
            value={email} 
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label>Nimimerkki</label>
          <input 
            type="text"
            className="form-input"
            placeholder=""
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            required
          />
        </div>
        

        <div className="form-group">
          <label>Salasana</label>
          <input 
            type="password"
            className="form-input"
            placeholder="*********"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {error && <p role="alert">{error}</p>}
        {notice && <p>{notice} <Link to="/login">Kirjaudu</Link></p>}

        <button type="submit" className="btn-submit">
          Rekisteröidy
        </button>
      </form>

      <p className="back-text">
        Onko sinulla jo tili? <Link to="/login">Kirjaudu sisään</Link>
      </p>
    </div>
  )
}
