import { Link, useNavigate } from 'react-router'
import testi from '../../assets/testi.png'
import {useAuth} from '../../AuthProvider'
import './NavBar.css'

export default function Navbar() {
  const { user, logout} = useAuth();
  const navigate = useNavigate();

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
            <h5 className="offcanvas-title" id="navbarOffcanvasLabel">Valikko</h5>
            <button type="button" className="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
          </div>
          
          <div className="offcanvas-body">
            <ul className="navbar-nav ms-auto mb-2 mb-lg-0">
              <li className="nav-item">
                <Link to="/" className="nav-link">Home</Link>
              </li>
              <li className="nav-item">
                <Link to="/films" className="nav-link">Films</Link>
              </li>
              <li className="nav-item">
                <Link to="/groups" className="nav-link">Groups</Link>
              </li>
              <li className="nav-item">
                <Link to="/lists" className="nav-link">Lists</Link>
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
                  Kirjaudu ulos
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
              </li>
              <li className="nav-item">
                <Link to="/register" className="nav-link">Create account</Link>
              </li>
              </>
              )}
            </ul>
          </div>
        </div>
      </div>
    </nav>
  )
}