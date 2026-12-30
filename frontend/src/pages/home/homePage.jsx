import { useContentStore } from "../../stores/content";
import  useAuthStore  from "../../stores/authUser.js";
import AuthScreen from "./AuthScreen";
import HomeScreen from "./homeScreen";

const HomePage = () => {
	const { contentType } = useContentStore();
	const { user } = useAuthStore();

	return <>{user ? <HomeScreen key={contentType} /> : <AuthScreen />}</>;
};
export default HomePage;
