import { Link, useNavigate } from 'react-router'
import testi from '../../assets/testi.png'
import {useAuth} from '../../AuthProvider'
import './NavBar.css'
import { useTranslation } from 'react-i18next'

export default function Navbar() {
  const { user, logout} = useAuth();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  async function signOut() {
    await logout();
    navigate('/', { replace: true});
  }

  return (

    <nav className="navbar navbar-expand-lg bg-light">
      <div className="container-fluid">
        <Link to="/" className="navbar-brand" >
        <img src= {testi} alt="Brand-logo" width="50" height="50"/> 
        </Link>
        
    

        <div 
          className="offcanvas offcanvas-end" 
          tabIndex="-1" 
          id="navbarOffcanvas" 
          aria-labelledby="navbarOffcanvasLabel"
        >
          <div className="offcanvas-header">
            <h5 className="offcanvas-title" id="navbarOffcanvasLabel">{t('nav.menu')}</h5>
            <button type="button" className="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
          </div>
          
          <div className="offcanvas-body">
            <ul className="navbar-nav ms-auto mb-2 mb-lg-0">
              <li className="nav-item">
                <Link to="/" className="nav-link">{t('nav.home')}</Link>
              </li>
              <li className="nav-item">
                <Link to="/films" className="nav-link">{t('nav.films')}</Link>
              </li>
              <li className="nav-item">
                <Link to="/groups" className="nav-link">{t('nav.groups')}</Link>
              </li>
              <li className="nav-item">
                <Link to="/lists" className="nav-link">{t('nav.lists')}</Link>
              </li>

              {user ? (
                <> 

                <li className="nav-item">
                  <button 
                  className = "btn btn-outline-danger btn-sm ms-2">
                    Arvostele
                  </button>
                </li>
                
                <li className="nav-item">
                  <span className="nav-link text-primary fw-bold">
                    {user.email || user.nickname}
                    </span>
                    </li>
              <li className="nav-item">
                <button onClick={signOut}
                className = "btn btn-outline-danger btn-sm ms-2">
                  {t('nav.logout')}
                </button>
                </li>
                </>
              ) : (
                <>
                <li className="nav-item">
                <Link to="/reviews" className="nav-link">Arvostelut</Link>
              </li>
                <li className="nav-item">
                <Link to="/login" className="nav-link">Sign In</Link>
                <Link to="/login" className="nav-link">{t('nav.signIn')}</Link>
              </li>
              <li className="nav-item">
                <Link to="/register" className="nav-link">{t('nav.createAccount')}</Link>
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
      </div>
    </nav>
  )
}