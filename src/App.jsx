import { useState, useEffect } from 'react'
import { Routes, Route } from 'react-router'
import axios from 'axios'
import './App.css'
import Footer from "./components/Footer/Footer.jsx";
import Header from "./components/Header/Header.jsx";
import NavBar from "./components/NavBar/NavBar.jsx";
import Films from "./Pages/Films/Films";
import Lists from "./Pages/Lists/Lists";
import Groups from "./Pages/Groups/Groups";
import CrtAccount from "./pages/CrtAccount/CrtAccount"
import SignIn from './pages/SignIn/SignIn';

//import Pages from "./Pages/Pages/Pages.jsx";


function App() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchData = async () => {
    setLoading(true)
    setError(null)
    
    try {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/`)
      setData(response.data)
    } catch (err) {
      setError(err.message)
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
    <Header/>
{/* 
      <h1>Tervetuloa sivustolle</h1>
      <h1>Docker Sample</h1>
      <div className="card">
        {loading && <p>Loading...</p>}
        
        {data && (
          <div style={{ marginTop: '20px', padding: '10px', background: '#f0f0f0' }}>
            <h3>Data from Backend:</h3>
            <ul style={{ textAlign: 'left', margin: '10px 0' }}>
              { data.map((item) => (
                <li key={item.id} style={{ marginBottom: '10px' }}>
                  {`ID: ${item.id} - ${item.description}`}
                </li>
              ))}
            </ul>
          </div>
        )}
        
        {error && (
          <div style={{ marginTop: '20px', padding: '10px', background: '#ffebee', color: 'red' }}>
            <h3>Error:</h3>
            <p>{error}</p>
          </div>
        )}
      </div> */}
      
      <main>
        <Routes>  
          <Route  path="/Films" element={<Films />} />

          <Route path="/login" element={<SignIn />} />
          <Route path="/register" element={<CrtAccount />} />

          <Route path="/Groups" element={<Groups />} />

          <Route path="/Lists" element={<Lists />} />
          <Route path="/SignIn" element={<SignIn />} />
          <Route path="/CrtAccount" element={<CrtAccount />} />

    
        </Routes>
      </main>

      <Footer/>
    </>
  )
}

export default App
