import React, { useState } from 'react'; 
import { Link, useNavigate, useLocation } from 'react-router';
import './SignIn.css';
import { useAuth } from '../../AuthProvider';
import { useTranslation } from "react-i18next";

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const {t} = useTranslation();
  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const authMessage = location.state?.message;
  const from = location.state?.from?.pathname || location.state?.from || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('emptyFields');
      return;
    }

    if (!isValidEmail(email)) {
      setError('invalidEmail');
      return;
    }

    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      if(err.status===403 || err.requires2FA){
        console.log("testi")
        navigate('/TwoFA', { state: { email: email } });
        return;
      }
      setError(err.message);
    }
  };

  return (
    <div className="login-container">
      <h2 className="login-title">{t('signin.signinto')}</h2>

      {authMessage && (
        <div className="auth-alert" role="status">
          {t(authMessage)}
        </div>
      )}
      
      <form onSubmit={handleSubmit} className="login-form" noValidate>
        <div className="form-group">
          <label>{t('signin.epost')}</label>
          <input
            type="email"
            className="form-input"
            placeholder={t('signin.epost-example')}
            value={email} 
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label>{t('signin.password')}</label>
          <input 
            type="password"
            className="form-input"
            placeholder="*********"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {error && (<p role="alert" style={{ color: 'red' }}>{t(`authErrors.${error}`, { defaultValue: error })}</p>)}

        <button type="submit" className="btn-submit">
          {t('signin.signin')}
        </button>
      </form>
      <p className="register-text">
           <Link to="/resetpassword">Unohtunut salasana?</Link>
      </p>
      <p className="register-text">
        {t('signin.doNotHaveAccount')} <Link to="/register">{t('signin.register')}</Link>
      </p>
    </div>
  );
}