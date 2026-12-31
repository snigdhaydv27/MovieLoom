import { Navigate, Route, Routes, useParams, useSearchParams, useMatch, useLocation } from "react-router-dom";
import HomePage from "./pages/home/homePage";
import LoginPage from "./pages/loginPage";
import SignUpPage from "./pages/signupPage";
import Footer from "./components/footer";
import { Toaster } from "react-hot-toast";
import  useAuthStore  from "./stores/authUser.js";
import { lazy, Suspense, useEffect } from "react";
import { Loader } from "lucide-react";


const Social = lazy(() => import("./pages/social"));
const Dashboard = lazy(() => import("./pages/dashboard"));
const WatchPage = lazy(() => import("./pages/watchPage"));
const RoomsPage = lazy(() => import("./pages/roomsPage"));
const ProfilePage = lazy(() => import("./pages/profilePage"));
const SearchPage = lazy(() => import("./pages/searchPage"));
const SearchHistoryPage = lazy(() => import("./pages/searchHistory"));
const NotFoundPage = lazy(() => import("./pages/notFoundPage"));

function WatchRoute() {
  const { type, id } = useParams();
  if (!/^[1-9]\d{0,9}$/.test(id)) return <NotFoundPage />;
  if (!type) return <Navigate replace to={"/watch/movie/" + id} />;
  if (!["movie", "tv"].includes(type)) return <NotFoundPage />;
  return <WatchPage key={type + id} />;
}

function App() {
  const { user, isCheckingAuth, authCheck } = useAuthStore();
  const { pathname } = useLocation();
  const [query] = useSearchParams();
  const directRoom = useMatch("/rooms/:code");
  const code = directRoom?.params.code || query.get("invite") || "";
  const invite = /^[a-z0-9]{6}$/i.test(code) ? "?invite=" + code.toUpperCase() : "";
  const afterLogin = invite ? "/rooms" + invite : "/";

  useEffect(() => {
    authCheck();
  }, [authCheck]);

  const loading = (
      <div className="h-screen">
        <div className="flex justify-center items-center bg-black h-full">
          <Loader className="animate-spin text-myColor-600 size-10" />
        </div>
      </div>
  );
  if (isCheckingAuth && !["/", "/login", "/signup"].includes(pathname)) return loading;
  return (
    <Suspense fallback={loading}>
     <Routes>
     <Route path='/' element={<HomePage />} />
				<Route path='/login' element={!user ? <LoginPage /> : <Navigate to={afterLogin} replace />} />
				<Route path='/signup' element={!user ? <SignUpPage /> : <Navigate to={afterLogin} replace />} />
				<Route path='/watch/:type?/:id' element={user ? <WatchRoute /> : <Navigate to={"/login"} />} />
        <Route path='/search' element={user ? <SearchPage /> : <Navigate to={"/login"} />} />
        <Route path="/rooms/:code?" element={user ? <RoomsPage key={user._id} /> : <Navigate replace to={"/login" + invite} />} />
        <Route path="/social" element={user ? <Social key={user._id} /> : <Navigate replace to="/login" />} />
        <Route path="/dashboard" element={user ? <Dashboard key={user._id} /> : <Navigate replace to="/login" />} />
        <Route path='/profile' element={user ? <ProfilePage key={user._id} /> : <Navigate to="/login" />} />
        <Route path='/history' element={user ? <SearchHistoryPage /> : <Navigate to={"/login"} />} />
        <Route path='/*' element={<NotFoundPage />} />
			</Routes>
      <Footer />
      <Toaster />
    </Suspense>
  );
}

export default App;
