import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import testi from '../../assets/testi.png'
import { useAuth } from '../../AuthProvider'
import './NavBar.css'
import { useTranslation } from 'react-i18next'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [imageError, setImageError] = useState(false)
  const profileMenuRef = useRef(null)

  useEffect(() => {
    setImageError(false)
  }, [user?.avatar_url])

  useEffect(() => {
    if (!profileMenuOpen) return

    function handleOutsideClick(e) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false)
      }
    }

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setProfileMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [profileMenuOpen])

  const profileInitials = (user?.nickname || user?.email || '?').slice(0, 2).toUpperCase()

  function closeMenu() {
    setMenuOpen(false)
    setProfileMenuOpen(false)
  }

  async function signOut() {
    await logout()
    closeMenu()
    navigate('/', { replace: true })
  }

  return (
    <nav className="site-navbar navbar navbar-expand-lg bg-light">
      <div className="container-fluid">
        <Link to="/" className="navbar-brand" onClick={closeMenu}>
          <img src={testi} alt={t('nav.home')} width="50" height="50" />
        </Link>

        <button
          type="button"
          className="navbar-toggler"
          aria-controls="siteNavigation"
          aria-expanded={menuOpen}
          aria-label={t('nav.menu')}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="navbar-toggler-icon" aria-hidden="true" />
        </button>

        <div id="siteNavigation" className={`collapse navbar-collapse${menuOpen ? ' show' : ''}`}>
          <ul className="navbar-nav ms-auto mb-2 mb-lg-0">
            <li className="nav-item">
              <Link to="/" className="nav-link" onClick={closeMenu}>{t('nav.home')}</Link>
            </li>
            <li className="nav-item">
              <Link to="/films" className="nav-link" onClick={closeMenu}>{t('nav.films')}</Link>
            </li>
            <li className="nav-item">
              <Link to="/groups" className="nav-link" onClick={closeMenu}>{t('nav.groups')}</Link>
            </li>
            <li className="nav-item">
              <Link to="/lists" className="nav-link" onClick={closeMenu}>{t('nav.lists')}</Link>
            </li>

            {user ? (
              <>
                 
                <li className="nav-item">
                  <Link
                    to="/reviewsButton"
                    className="btn btn-outline-primary btn-sm ms-2"
                    onClick={closeMenu}
                  >
                    {t('nav.review')}
                  </Link>
                </li>
                <li className="nav-item nav-profile-menu" ref={profileMenuRef}>
                  <button
                    type="button"
                    className="nav-link nav-profile-link ms-lg-2"
                    aria-expanded={profileMenuOpen}
                    aria-haspopup="menu"
                    aria-label={t('nav.profile')}
                    title={user.nickname || user.email}
                    onClick={() => setProfileMenuOpen((open) => !open)}
                  >
                    <span className="nav-avatar">
                      {user.avatar_url && !imageError ? (
                        <img
                          src={user.avatar_url}
                          alt={user.nickname || user.email || t('nav.profile')}
                          className="nav-avatar-img"
                          onError={() => setImageError(true)}
                        />
                      ) : (
                        <span aria-hidden="true">{profileInitials}</span>
                      )}
                    </span>
                  </button>

                  {profileMenuOpen && (
                    <div className="nav-profile-dropdown" role="menu">
                      <div className="nav-profile-header">
                        <strong>{user.nickname || user.email}</strong>
                        {user.nickname && user.nickname !== user.email && (
                          <span>{user.email}</span>
                        )}
                      </div>

                      <Link
                        to="/profile"
                        className="nav-profile-item"
                        role="menuitem"
                        onClick={closeMenu}
                      >
                        {t('nav.profile')}
                      </Link>

                      <button
                        type="button"
                        className="nav-profile-item nav-profile-logout"
                        role="menuitem"
                        onClick={signOut}
                      >
                        {t('nav.logout')}
                      </button>
                    </div>
                  )}
                </li>
              </>
            ) : (
              <>
                <li className="nav-item">
                  <Link to="/reviews" className="nav-link" onClick={closeMenu}>{t('nav.reviews')}</Link>
                </li>
                <li className="nav-item">
                  <Link to="/login" className="nav-link" onClick={closeMenu}>{t('nav.signIn')}</Link>
                </li>
                <li className="nav-item">
                  <Link to="/register" className="nav-link" onClick={closeMenu}>{t('nav.createAccount')}</Link>
                </li>
              </>
            )}
            <li className="nav-item ms-lg-3 mt-2 mt-lg-0">
              <div className="btn-group btn-group-sm" role="group" aria-label="Language switch">
                <button
                  type="button"
                  className={`btn ${i18n.resolvedLanguage === 'fi' ? 'btn-primary' : 'btn-outline-primary'}`}
                  onClick={() => i18n.changeLanguage('fi')}
                >
                  FI
                </button>
                <button
                  type="button"
                  className={`btn ${i18n.resolvedLanguage === 'en' ? 'btn-primary' : 'btn-outline-primary'}`}
                  onClick={() => i18n.changeLanguage('en')}
                >
                  EN
                </button>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  )
}
