import { Link } from 'react-router'
import testi from '../../assets/testi.png'
import './Navbar.css'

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
<<<<<<< HEAD
                <Link to="/Films" className="nav-link">Elokuvat</Link>
              </li>
              <li className="nav-item">
                <Link to="/Groups" className="nav-link">Ryhmät</Link>
              </li>
              <li className="nav-item">
                <Link to="/Lists" className="nav-link">Listat</Link>
              </li>
              <li className="nav-item">
                <Link to="/SignIn" className="nav-link">Kirjaudu sisään</Link>
              </li>
              <li className="nav-item">
                <Link to="/CrtAccount" className="nav-link">Rekisteröidy</Link>
=======
                <Link to="/films" className="nav-link">Films</Link>
              </li>
              <li className="nav-item">
                <Link to="/groups" className="nav-link">Groups</Link>
              </li>
              <li className="nav-item">
                <Link to="/lists" className="nav-link">Lists</Link>
              </li>
              <li className="nav-item">
                <Link to="/login" className="nav-link">Sign In</Link>
              </li>
              <li className="nav-item">
                <Link to="/register" className="nav-link">Create account</Link>
>>>>>>> 4a1df77137447f6917d6a239f34564f64e615e1a
              </li>
            </ul>
          </div>
        </div>
      </div>
    </nav>
  )
}