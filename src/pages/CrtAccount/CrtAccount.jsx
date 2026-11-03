import "./CrtAccount.css"
import React from 'react'
import { useState } from 'react'; 
import { Link } from 'react-router-dom';

export default function CrtAccount() {
  const [email, setEmail] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
  }

  return (
    <div className="register" style={{ maxWidth: '400px' }}>
      <h2>Rekisteröidy</h2>
      <form onSubmit={handleSubmit}> 
        <div className="email">
          <label className="form-label">Sähköposti</label>
          <input
            type="email"
            className="form"
            placeholder="esimerkki@mail.com"
            value={email} 
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="nickname">
          <label className="form-label">Nimimerkki</label>
          <input 
            type="text"
            className="form"
            placeholder=""
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            required
          />
        </div>
        

        <div className="password">
          <label className="form-label">Salasana</label>
          <input 
            type="password"
            className="form"
            placeholder="*********"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <button type="submit" className="btn-submit">
          Rekisteröidy
        </button>
      </form>

      <p className="back">
        Onko sinulla jo tili? <Link to="/login">Login</Link>
      </p>
    </div>
  )
}