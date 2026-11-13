import { Link } from 'react-router'
import testi from '../../assets/testi.png'
import './NavBar.css'

export default function Navbar() {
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
                <Link to="/" className="nav-link">Kotisivu</Link>
              </li>
              <li className="nav-item">
                <Link to="/films" className="nav-link">Elokuvat</Link>
              </li>
              <li className="nav-item">
                <Link to="/groups" className="nav-link">Ryhmät</Link>
              </li>
              <li className="nav-item">
                <Link to="/lists" className="nav-link">Listat</Link>
              </li>
              <li className="nav-item">
                <Link to="/reviews" className="nav-link">Arvostelut</Link>
              </li>
              <li className="nav-item">
                <Link to="/login" className="nav-link">Kirjaudu sisään</Link>
              </li>
              <li className="nav-item">
                <Link to="/register" className="nav-link">Rekisteröidy</Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </nav>
  )
}
