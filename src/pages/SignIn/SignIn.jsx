<<<<<<< HEAD
import React from 'react'
import "./SignIn.css"
import { useState } from 'react'; 
=======
import React, { useState } from 'react'; 
>>>>>>> 4a1df77137447f6917d6a239f34564f64e615e1a
import { Link } from 'react-router';
import './SignIn.css';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
  };

  return (
    <div className="login-container">
      <h2 className="login-title">Kirjaudu sisään</h2>
      
      <form onSubmit={handleSubmit} className="login-form"> 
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

        <button type="submit" className="btn-submit">
          Kirjaudu
        </button>
      </form>

      <p className="register-text">
        Eikö sinulla ole tiliä? <Link to="/register">Rekisteröidy</Link>
      </p>
    </div>
  );
}