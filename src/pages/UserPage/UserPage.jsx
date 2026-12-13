import "./UserPage.css"
import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from "../../api";
import { Trans, useTranslation } from "react-i18next";
import { useAuth } from "../../AuthProvider";
import { fetchOwnReviews } from '../Reviews/Reviews.jsx'
import { deleteMovieReview } from '../Reviews/Reviews.jsx'

function ProfileGroups() {
  const { t } = useTranslation();
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    api('/groups', { signal: controller.signal })
      .then(({ groups }) => {
        if (!controller.signal.aborted) setResult({ groups });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ error: true });
      });
    return () => controller.abort();
  }, []);

  let content;
  if (!result) {
    content = <p>{t('groups.loadingGroups')}</p>;
  } else if (result.error) {
    content = <p role="alert">{t('groups.errors.requestFailed')}</p>;
  } else if (result.groups.length === 0) {
    content = (
      <p>
        <Trans i18nKey="groups.noMemberships" components={{ searchLink: <Link to="/groups?tab=search" /> }} />
      </p>
    );
  } else {
    content = (
      <ul className="user-summary-list">
        {result.groups.map((group) => {
          let roleLabel = 'groups.member';
          if (group.is_admin) roleLabel = 'groups.admin';

          return (
            <li key={group.id}>
              <span>
                <Link to={`/groups/${group.id}`}>{group.name}</Link>{' - '}{t(roleLabel)}
              </span>
              <span>{t('groups.memberCount', { current: group.member_count, max: group.max_members })}</span>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <section className="user-summary" aria-labelledby="profile-groups-heading">
      <h2 id="profile-groups-heading">{t('profile.myGroups')}</h2>
      {content}
    </section>
  );
}

export default function UserPage(){
    const { user, logout, updateUser } = useAuth();
    const [email, setEmail] = useState(user?.email || '');
    const [nickname, setNickname] = useState(user?.nickname || '');
    const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || '');
    const [password, setPassword] = useState('');
    const [retypedPassword, setRetypedPassword] = useState('');
    const [currentPassword, setCurrentPassword] = useState('');
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [error, setError] = useState('');
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [ownLists, setOwnLists] = useState([]);
    const [imageError, setImageError] = useState(false)
    const [reviews, setReviews] = useState([]);
    const [movies, setMovies] = useState([])
    const [amount, setAmount] = useState(3)
    const[testi,setTesti] = useState("")
    const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
    function isValidAvatarUrl(value) {
      const url = value.trim();
      if (url.length > 255) return false;
      if (url.startsWith('https://')) return true;
      if (url.startsWith('http://')) return true;
      if (url.startsWith('/')) return true;
      return false;
    }
    const [saving, setSaving] = useState(false);
    const [success, setSuccess] = useState('');

    useEffect(() => {
      async function loadLists() {
        try {
          const data = await api('/lists');
          setOwnLists(data.ownLists);
        } catch (err) {
          setError(err.message);
        } finally {
          setLoading(false);
        }
      }
      loadLists();
    }, []);

    const handleLogout = async () => {
      await logout();
      navigate('/login', { replace: true });
    };

    //reviews
  useEffect(() => {


  fetchOwnReviews()
    .then(data => {
      
        setReviews(Array.isArray(data) ? data : [])
      
    })
    .catch(() => {
     
        setReviews([])
      
    })

  // return () => {
  //   cancelled = true
  // }
}, [])  

  // async function deleteOwnReviews(id) {
  //   await deleteMovieReview(id);
  // }



// reviews

    const handleSave = async (e) => {
      e.preventDefault();

      if (saving) return;
      setError('');
      setSuccess('');

      if (!email.trim() || !nickname.trim()) {
        setError('emptyFields');
        return;
      }

      if (!isValidEmail(email)) {
        setError('invalidEmail');
        return;
      }

      if (password !== retypedPassword) {
        setError('passwordMismatch');
        return;
      }

      if (
        !password &&
        email.trim() === (user?.email || '') &&
        nickname.trim() === (user?.nickname || '') &&
        avatarUrl.trim() === (user?.avatar_url || '')
      ) {
        setError('sameInfo');
        return;
      }

      if (avatarUrl.trim() && !isValidAvatarUrl(avatarUrl)) {
        setError('invalidAvatarUrl');
        return;
      }

      if (password && !currentPassword) {
        setError('currentPasswordRequired');
        return;
      }

      if (password && (password.length < 8 || password.length > 128)) {
        setError('invalidPassword');
        return;
      }

      const payload = {
        nickname: nickname.trim(),
        email: email.trim(),
        avatar_url: avatarUrl.trim() || null,
      };
      if (password) {
        payload.password = password;
        payload.currentPassword = currentPassword;
      }

      setSaving(true);
      try {
        const data = await api('/auth/me', {
          method: 'PATCH',
          body: JSON.stringify(payload)
        });
        if (data?.user && updateUser) {
          updateUser(data.user);
        }
        setPassword('');
        setRetypedPassword('');
        setCurrentPassword('');
        setShowNewPassword(false);
        setShowCurrentPassword(false);
        setSuccess('profile.saved');
      } catch (err) {
        setError(err.message);
      } finally {
        setSaving(false);
      }
    };

    useEffect(() => {
      if (!user) return;
      setNickname(user.nickname || '');
      setEmail(user.email || '');
      setAvatarUrl(user.avatar_url || '');
      setImageError(false);
    }, [user]);

    const avatarPreview = avatarUrl.trim();




    return (
    <div className="user-page">
      <section className="user-profile-header">
        <div className="user-avatar">
          {avatarPreview && !imageError ? (
            <img
              src={avatarPreview}
              alt={user?.nickname || ''}
              className="user-avatar-img"
              onError={() => setImageError(true)}
            />
          ) : (
            <span aria-hidden="true">
              {user?.nickname?.slice(0, 2).toUpperCase()}
            </span>
          )}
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
        <form onSubmit={handleSave} className="user-form" noValidate>
          <div className="user-form-row">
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
              <label htmlFor="profile-email">{t('profile.email')}</label>
              <input
                id="profile-email"
                type="email"
                className="form-input"
                placeholder={t('profile.emailPlaceholder')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="profile-avatar">{t('profile.avatarUrl')}</label>
            <div className="avatar-input-row">
              <input
                id="profile-avatar"
                type="url"
                className="form-input"
                placeholder={t('profile.avatarUrlPlaceholder')}
                value={avatarUrl}
                onChange={(e) => {
                  setAvatarUrl(e.target.value);
                  setImageError(false);
                }}
              />
              {avatarUrl && (
                <button
                  type="button"
                  className="btn-remove-avatar"
                  onClick={() => {
                    setAvatarUrl('');
                    setImageError(false);
                  }}
                >
                  {t('profile.removeAvatar')}
                </button>
              )}
            </div>
          </div>

          <div className="user-form-row user-password-row">
            <div className="form-group">
              <label htmlFor="profile-password">{t('profile.password')}</label>
              <div className="password-input-wrap">
                <input
                  id="profile-password"
                  type={showNewPassword ? 'text' : 'password'}
                  className="form-input password-input"
                  placeholder={t('profile.passwordPlaceholder')}
                  value={password}
                  onChange={(e) => {
                    const value = e.target.value;
                    setPassword(value);
                    if (!value) {
                      setCurrentPassword('');
                      setShowCurrentPassword(false);
                    }
                  }}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="btn-toggle-password"
                  aria-label={showNewPassword ? t('profile.hidePassword') : t('profile.showPassword')}
                  aria-pressed={showNewPassword}
                  onClick={() => setShowNewPassword((prev) => !prev)}
                >
                  <i className={showNewPassword ? 'fa fa-eye-slash' : 'fa fa-eye'} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="profile-retype-password">{t('profile.retypePassword')}</label>
              <input
                id="profile-retype-password"
                type="password"
                className="form-input"
                value={retypedPassword}
                onChange={(e) => setRetypedPassword(e.target.value)}
                autoComplete="new-password"
                aria-invalid={error === 'passwordMismatch'}
              />
            </div>

            {password && (
              <div className="form-group current-password-group">
                <label htmlFor="profile-current-password">{t('profile.currentPassword')}</label>
                <div className="password-input-wrap">
                  <input
                    id="profile-current-password"
                    type={showCurrentPassword ? 'text' : 'password'}
                    className="form-input password-input"
                    placeholder={t('profile.currentPasswordPlaceholder')}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="btn-toggle-password"
                    aria-label={showCurrentPassword ? t('profile.hidePassword') : t('profile.showPassword')}
                    aria-pressed={showCurrentPassword}
                    onClick={() => setShowCurrentPassword((prev) => !prev)}
                  >
                    <i className={showCurrentPassword ? 'fa fa-eye-slash' : 'fa fa-eye'} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {error && <p role="alert">{t(`authErrors.${error}`, { defaultValue: error })}</p>}
          {success && <p role="status">{t(success)}</p>}

          <button type="submit" className="btn-submit" disabled={saving}>
            {saving ? t('profile.saving') : t('profile.save')}
          </button>
        </form>
      </section>

      <ProfileGroups />

      <section className="user-summary">
        <h2>{t('profile.myLists')}</h2>
        {loading ? (
          <p>{t('lists.loading')}</p>
        ) : ownLists.length === 0 ? (
          <p>{t('lists.noOwnLists')}</p>
        ) : (
          <ul className="user-summary-list">
            {ownLists.map((list) => (
              <li key={list.list_id}>
                <span>{list.title}</span>{' '}
                <span>
                  ({list.movie_count} {list.movie_count === 1 ? t('lists.movieOne') : t('lists.movieOther')})
                </span>
              </li>
            ))}
          </ul>
        )}
        <Link to="/lists">{t('profile.viewAllLists')}</Link>
      </section>

{/* tee omat arvostelut näkyviin */}

      <section className="user-summary">
        <h2>Omat arvostelut</h2>
        
        {loading ? (
          <p>Ladataan arvosteluja</p>
        ) : reviews.length === 0 ? (<p>Sinulla ei ole arvosteluja</p>) : (
          <ul className="movie-reviews-list">
            {reviews.slice(0,amount).map((review) => (
              
            <li className="movie-reviews-box" key={review.id}>
              <Link to={`/movieownpage/${review.movie_id}`} >
              <img
                src={`https://image.tmdb.org/t/p/w500${review.poster_path}`}
                alt={`${review.title} - juliste`}
                className="movie-detail-poster"                
              />
              </Link>
            <div className="movie-review-content">
              <div className="movie-review-meta">
                <p value= {review.id}> {review.nickname}   {review.created_at?.split('T')[0]} </p>

                <div >{[1,2,3,4,5].map((star) => 
                <span key={star} className={review.rating >= star ? "fa fa-star checked" : "fa fa-star"}></span>
                )}
                </div>
                <button type="button" onClick={() => {deleteMovieReview(review.log_id).then(() => fetchOwnReviews())
              .then(data => {
                setReviews(Array.isArray(data) ? data : [])
              })
              .catch(() => {setReviews([]) 
              });
              }} className="btn btn-outline-danger btn-sm ms-auto">Poista</button>
              </div>

              <p className="movie-review-text-profile" value= {review.id} >{review.review_text}</p>
              </div>

            </li>
           ))}</ul>
           )}
        {/* )} */}
        {reviews.length > amount ? (
        <button type="button" onClick={() => {setAmount(reviews.length)}} className="btn btn-link p-0 align-baseline text-decoration-none">Näytä kaikki arvostelut</button>
        ) : reviews.length > 3 && amount > 3 ? (
          <button type="button" onClick={() => {setAmount(3)}} className="btn btn-link p-0 align-baseline text-decoration-none">Piilota</button>
        ) : null}
      </section>

      
    </div>
  );
}
