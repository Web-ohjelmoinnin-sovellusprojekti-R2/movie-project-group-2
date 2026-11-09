import { useState } from 'react';
import { useNavigate, Link } from 'react-router';
import { useAuth } from '../../AuthProvider'; 
import './SignIn.css';

export default function SignIn() {
  const {login} = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      await login(e.target.email.value, e.target.password.value);
      navigate('/lists', { replace: true });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="login-container">
      <h2 className="login-title">Kirjaudu sisään</h2>
      
      <form onSubmit={submit} className="login-form"> 
        <div className="form-group">
          <label>Sähköposti</label>
          <input
            name = "email"
            type="email"
            className="form-input"
            placeholder="esimerkki@mail.com"
            required
          />
        </div>

        <div className="form-group">
          <label>Salasana</label>
          <input 
            name = "password"
            type="password"
            className="form-input"
            placeholder="*********"
            required
          />
        </div>

        {error && <p role="alert">{error}</p>}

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