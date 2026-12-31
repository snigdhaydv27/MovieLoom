import axios from "../utils/axios";
import toast from "react-hot-toast";
import { create } from "zustand";

 const useAuthStore = create((set, get) => ({
	user: null,
	isSigningUp: false,
	isCheckingAuth: true,
	isLoggingOut: false,
	isLoggingIn: false,
	signup: async (credentials) => {
		set({ isSigningUp: true, isCheckingAuth: false });
		try {
			const response = await axios.post("/api/v1/auth/signup", credentials);
			set({ user: response.data.user, isSigningUp: false });
			toast.success("Account created successfully");
		} catch (error) {
			toast.error(error.response?.data?.message || "Signup failed");
			set({ isSigningUp: false, user: null });
		}
	},
	login: async (credentials) => {
		set({ isLoggingIn: true, isCheckingAuth: false });
		try {
			const response = await axios.post("/api/v1/auth/login", credentials);
			set({ user: response.data.user, isLoggingIn: false });
		} catch (error) {
			set({ isLoggingIn: false, user: null });
			toast.error(error.response?.data?.message || "Login failed");
		}
	},
	logout: async () => {
		set({ isLoggingOut: true });
		try {
			await axios.post("/api/v1/auth/logout");
			set({ user: null, isLoggingOut: false });
			toast.success("Logged out successfully");
		} catch (error) {
			set({ isLoggingOut: false });
			toast.error(error.response?.data?.message || "Logout failed");
		}
	},
	authCheck: async () => {
		set({ isCheckingAuth: true });
		try {
			const response = await axios.get("/api/v1/auth/authCheck");	

			if (get().isCheckingAuth) set({ user: response.data.user, isCheckingAuth: false });
		} catch {
			if (get().isCheckingAuth) set({ isCheckingAuth: false, user: null });
		}
	},
}));

export default useAuthStore;
axios.interceptors.response.use(response => response, error => {
	if (error.response?.status === 401 && error.config?.url !== "/api/v1/auth/authCheck") useAuthStore.setState({ user: null });
	return Promise.reject(error);
});
