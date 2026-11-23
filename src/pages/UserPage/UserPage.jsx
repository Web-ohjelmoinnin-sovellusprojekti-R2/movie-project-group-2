import "./UserPage.css"
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from "../../api";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../AuthProvider";

export default function UserPage(){
    const [email, setEmail] = useState('');
    const [nickname, setNickname] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const [loading, setLoading] = useState(true);

    useEffect(() => {
      let active = true;
      api('/profile')
        .then((data) => {
          if (active) {
            setOwnLists(data.ownLists);
          }
        })
        .catch((err) => { if (active) setError(err.message); })
        .finally(() => { if (active) setLoading(false); });
      return () => { active = false; }; 
    }, [])
    
    return (
    <div className="user-page">
      <section className="user-profile-header">
        <div className="user-avatar" aria-hidden="true">
          {user?.nickname?.slice(0, 2).toUpperCase()}
        </div>
        <div className="user-info">
          <h1>{user?.nickname}</h1>
          <p>{user?.email}</p>
        </div>
        <button type="button" onClick={handleLogout} className="btn-logout">
          {t('profile.logout')}
        </button>
      </section>

      <section className="user-about">
        <h2>{t('profile.aboutMe')}</h2>
        <form onSubmit={handleSave} className="user-form">
          <div className="form-group">
            <label htmlFor="profile-nickname">{t('profile.nickname')}</label>
            <input
              id="profile-nickname"
              type="text"
              className="form-input"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="profile-bio">{t('profile.bio')}</label>
            <textarea
              id="profile-bio"
              className="form-input"
              rows={4}
              placeholder={t('profile.bioPlaceholder')}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>

          {error && <p role="alert">{error}</p>}

          <button type="submit" className="btn-submit">
            {t('profile.save')}
          </button>
        </form>
      </section>

      <section className="user-lists-summary">
        <h2>{t('profile.myLists')}</h2>
        <Link to="/lists">{t('profile.viewAllLists')}</Link>
      </section>
    </div>
  );
}