import "./CrtAccount.css"
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from "../../api";
import { useTranslation } from "react-i18next";
import TwoFA from "../TwoFA/TwoFA.jsx";


export default function CrtAccount() {
  const [email, setEmail] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { t } = useTranslation();
  const navigate = useNavigate();

  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !nickname.trim() || !password) {
      setError('emptyFields');
      return;
    }

    if (!isValidEmail(email)) {
      setError('invalidEmail');
      return;
    }

    try {
      await api('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, nickname, password })
      });
    
      navigate('/TwoFA', {
        state: {
          email: email
        }
      });
      // navigate('/login', {
      //   state: {
      //     message: 'register.registered'
      //   }
      // });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="register-container">
      <h2 className="register-title">{t('register.register')}</h2>
      <form onSubmit={handleSubmit} className="register-form" noValidate>
        <div className="form-group">
          <label>{t('register.epost')}</label>
          <input
            type="email"
            className="form-input"
            placeholder={t('register.epost-example')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label>{t('register.nickname')}</label>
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
          <label>{t('register.password')}</label>
          <input
            type="password"
            className="form-input"
            placeholder="*********"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {error && (
          <p role="alert">
            {t(`authErrors.${error}`, { defaultValue: error })}
          </p>
        )}

        <button type="submit" className="btn-submit">
          {t('register.register')}
        </button>
      </form>

      <p className="back-text">
        {t('register.haveAccount')} <Link to="/login">{t('register.signinto')}</Link>
      </p>
    </div>
  );
}