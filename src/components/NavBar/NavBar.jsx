import { useState } from 'react'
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

  function closeMenu() {
    setMenuOpen(false)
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
                    className="btn btn-outline-danger btn-sm ms-lg-2 d-inline-flex align-items-center"
                    onClick={closeMenu}
                  >
                    Arvostele
                  </Link>
                </li>
                <li className="nav-item">
                  <Link
                    to="/profile"
                    className="nav-link text-primary fw-bold"
                    aria-label={t('nav.profile')}
                    onClick={closeMenu}
                  >
                    {user.nickname || user.email}
                  </Link>
                </li>
                <li className="nav-item">
                  <button type="button" onClick={signOut} className="btn btn-outline-danger btn-sm ms-lg-2">
                    {t('nav.logout')}
                  </button>
                </li>
              </>
            ) : (
              <>
                <li className="nav-item">
                  <Link to="/reviews" className="nav-link" onClick={closeMenu}>Arvostelut</Link>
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
