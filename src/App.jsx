import { useState, useEffect } from 'react'
import { Routes, Route } from 'react-router'
import axios from 'axios'
import './App.css'
import Footer from "./components/Footer/Footer.jsx";
import Header from "./components/Header/Header.jsx";
import NavBar from "./components/NavBar/NavBar.jsx";
import Films from "./pages/Films/Films";
import Lists from "./pages/Lists/Lists";
import Groups from "./pages/Groups/Groups";
import MovieOwnPage from './pages/movieOwnPage/movieOwnPage.jsx';
import CrtAccount from "./pages/CrtAccount/CrtAccount"
import SignIn from './pages/SignIn/SignIn';
import Reviews from './pages/Reviews/Reviews';


function App() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchData = async () => {
    setLoading(true)
    setError(null)
    
    try {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/movies/popular`)
      setData(response.data)
    } catch (err) {
      setError(err.response?.data?.error?.message || err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  return (
    <>
      <NavBar/>
      
      <main>
        <Routes>  
          <Route
            path="/"
            element={<Header data={data} loading={loading} error={error} />}
          />
          <Route  path="/Films" element={<Films />} />
          <Route path="/groups" element={<Groups />} />
          <Route path="/login" element={<SignIn />} />
          <Route path="/register" element={<CrtAccount />} />
          <Route path="/lists" element={<Lists />} />
          <Route path="/reviews" element={<Reviews />} />
          <Route
            path="/movieownpage/:id"
            element={<MovieOwnPage />}
          />
          <Route path="/movieownpage/:id/cast" element={<MovieOwnPage showCredits />} />

    
        </Routes>
      </main>

      <Footer/>
    </>
  )
}

export default App
