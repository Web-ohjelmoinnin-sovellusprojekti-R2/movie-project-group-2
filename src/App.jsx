import { useState, useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router'
import axios from 'axios'
import './App.css'
import Footer from "./components/Footer/Footer.jsx";
import Header from "./components/Header/Header.jsx";
import NavBar from "./components/NavBar/NavBar.jsx";
import Films from "./pages/Films/Films";
import Lists, { MovieLists } from "./pages/Lists/Lists";
import ListDetails from "./pages/Lists/ListDetails";
import EditList from "./pages/Lists/EditList";
import NewList from "./pages/Lists/NewList";
import Groups from './pages/Groups/Groups';
import GroupsPage from './pages/Groups/GroupsPage';
import { initialGroups } from './pages/Groups/initialGroups';
import MovieOwnPage from './pages/movieOwnPage/movieOwnPage.jsx';
import PersonOwnPage from './pages/personOwnPage/personOwnPage.jsx';
import CrtAccount from "./pages/CrtAccount/CrtAccount"
import SignIn from './pages/SignIn/SignIn';
import Reviews from './pages/Reviews/Reviews';
import ReviewsButton from './pages/Reviews/ReviewsButton';

import ProtectedRoute from './ProtectedRoute.jsx';
import { AuthProvider } from './AuthProvider.jsx';
import UserPage from './pages/UserPage/UserPage';

function App() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [groups, setGroups] = useState(initialGroups)
  const page = 1;

  const fetchData = async () => {
    setLoading(true)
    setError(null)
    
    try {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/movies/popular?page=${encodeURIComponent(page)}`)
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
    <AuthProvider>
      <NavBar/>
      
      <main>
        <Routes>  
          <Route
            path="/"
            element={<Header data={data} loading={loading} error={error} />}
          />
          <Route path="/films" element={<Films />} />
          <Route path="/login" element={<SignIn />} />
          <Route path="/register" element={<CrtAccount />} />
          <Route path="/lists" element={<Lists />} />
          <Route
            path="/movieownpage/:id"
            element={<MovieOwnPage />}
          />
          <Route path="/movieownpage/:id/cast" element={<MovieOwnPage showCredits />} />
          <Route path="/personownpage/:id" element={<PersonOwnPage />} />
          <Route path="/personownpage/:id/movies" element={<PersonOwnPage showMovies />} />

    
          <Route element = {<ProtectedRoute />}>
            <Route path="/movieownpage/:id/lists" element={<MovieLists />} />
            <Route path="/lists" element={<Lists />} />
            <Route path="/lists/new" element={<NewList />} />
            <Route path="/lists/:id" element={<ListDetails />} />
            <Route path="/lists/:id/edit" element={<EditList />} />
            <Route path="/groups" element={<Groups groups={groups} setGroups={setGroups} />} />
            <Route path="/groups/:id" element={<GroupsPage groups={groups} setGroups={setGroups} />} />
            <Route path="/profile" element={<UserPage />} />
            <Route path="/reviews" element={<Reviews />} />
            <Route path="/Reviews/:id" element={<Reviews />} />
            <Route path="/ReviewsButton" element={<ReviewsButton />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <Footer/>
    </AuthProvider>
  )
}

export default App
