import React from 'react'
import "./SignIn.css"
import { useState } from 'react'; 
import { Link } from 'react-router-dom';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
  };

  return (
    <div className="login" style={{ maxWidth: '400px' }}>
      <h2>Kirjaudu sisään</h2>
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

        <div className="password">
          <label className="form-label">Salasana</label>
          <input 
            type="password"
            className="form-control"
            placeholder="*********"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <button type="submit" className="btn-submit">
          Kirjaudu
        </button>
      </form>

      <p className="register">
        Eikö sinulla ole tiliä? <Link to="/register">Rekisteröidy</Link>
      </p>
    </div>
  );
}