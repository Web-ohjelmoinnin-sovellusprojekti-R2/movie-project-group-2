import "./CrtAccount.css"
import { useState } from 'react'; 
import { Link } from 'react-router';
import { api } from "../../api";

export default function CrtAccount() {
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await api('/auth/register', {
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
        body: JSON.stringify({ email: e.target.email.value, nickname: e.target.nickname.value, password: e.target.password.value })
      });
      setNotice('Tili luotu. Siirry kirjautumaan.');
      e.target.reset();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="register-container">
      <h2 className="register-title">Rekisteröidy</h2>
      <form onSubmit={submit} className="register-form"> 
        <div className="form-group">
          <label>Sähköposti</label>
          <input
            name="email"
            type="email"
            className="form-input"
            placeholder="esimerkki@mail.com"
            required
          />
        </div>

        <div className="form-group">
          <label>Nimimerkki</label>
          <input 
            name = "nickname"
            type="text"
            className="form-input"
            placeholder=""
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
