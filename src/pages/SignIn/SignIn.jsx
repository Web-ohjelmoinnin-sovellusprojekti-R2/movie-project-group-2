import React, { useState } from 'react'; 
import { Link, useNavigate, useLocation } from 'react-router';
import './SignIn.css';
import { useAuth } from '../../AuthProvider';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const authMessage = location.state?.message;
  const from = location.state?.from?.pathname || location.state?.from || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="login-container">
      <h2 className="login-title">Kirjaudu sisään</h2>

      {authMessage && (
        <div className="auth-alert" role="status">
          {authMessage}
        </div>
      )}
      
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

        {error && <p role="alert" style={{ color: 'red' }}>{error}</p>}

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