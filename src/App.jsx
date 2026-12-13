import { Routes, Route, Navigate } from 'react-router'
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
import MovieOwnPage from './pages/movieOwnPage/movieOwnPage.jsx';
import PersonOwnPage from './pages/personOwnPage/personOwnPage.jsx';
import CrtAccount from "./pages/CrtAccount/CrtAccount"
import SignIn from './pages/SignIn/SignIn';
import Reviews from './pages/Reviews/Reviews';
import ReviewsButton from './pages/Reviews/ReviewsButton';
import TwoFA from './pages/TwoFA/TwoFA';
import ResetPassword from './pages/TwoFA/ResetPassword';




import ProtectedRoute from './ProtectedRoute.jsx';
import { AuthProvider } from './AuthProvider.jsx';
import UserPage from './pages/UserPage/UserPage';
import AiAssistant from './components/AiAssistant/AiAssistant.jsx';

function App() {
  return (
    <AuthProvider>
      <NavBar/>
      
      <main>
        <Routes>  
          <Route path="/" element={<Header />} />
          <Route path="/films" element={<Films />} />
          <Route path="/login" element={<SignIn />} />
          <Route path="/register" element={<CrtAccount />} />
          <Route path="/lists" element={<Lists />} />
          <Route path="/lists/:id" element={<ListDetails />} />
          <Route path="/movieownpage/:id/lists" element={<MovieLists />} />
          <Route
            path="/movieownpage/:id"
            element={<MovieOwnPage />}
          />
          <Route path="/movieownpage/:id/cast" element={<MovieOwnPage showCredits />} />
          <Route path="/personownpage/:id" element={<PersonOwnPage />} />
          <Route path="/personownpage/:id/movies" element={<PersonOwnPage showMovies />} />
          <Route path="/TwoFa" element={<TwoFA/>} />
          <Route path="/ResetPassword" element={<ResetPassword/>} />


    
          <Route element = {<ProtectedRoute />}>
            <Route path="/lists/new" element={<NewList />} />
            <Route path="/lists/:id/edit" element={<EditList />} />
            <Route path="/groups" element={<Groups />} />
            <Route path="/groups/:id" element={<GroupsPage />} />
            <Route path="/groups/:groupId/lists/new" element={<NewList />} />
            <Route path="/groups/:groupId/lists/:id" element={<ListDetails />} />
            <Route path="/groups/:groupId/lists/:id/edit" element={<EditList />} />
            <Route path="/profile" element={<UserPage />} />
            <Route path="/reviews" element={<Reviews />} />
            <Route path="/Reviews/:id" element={<Reviews />} />
            <Route path="/ReviewsButton" element={<ReviewsButton />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <AiAssistant/>
      <Footer/>
    </AuthProvider>
  )
}

export default App
