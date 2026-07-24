import { createContext, useContext, useState, useEffect } from "react";
import apiClient from "../api/client";
import { supabase } from "../api/supabaseClient";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchCurrentUser = async () => {
        try {
            const res = await apiClient.get("/api/me");
            setUser(res.data);
        } catch {
            localStorage.removeItem("access_token");
            localStorage.removeItem("refresh_token");
            setUser(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        // getSession() waits for Supabase to finish parsing any OAuth
        // redirect info from the URL before resolving.
        supabase.auth.getSession().then(({ data: { session } }) => {
            if (session) {
                localStorage.setItem("access_token", session.access_token);
                localStorage.setItem("refresh_token", session.refresh_token);
                fetchCurrentUser();
            } else {
                setLoading(false);
            }
        });

        // Listen for future auth changes (login, logout, token refresh)
        const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === "SIGNED_IN" && session) {
                localStorage.setItem("access_token", session.access_token);
                localStorage.setItem("refresh_token", session.refresh_token);
                fetchCurrentUser();
            }
            if (event === "SIGNED_OUT") {
                setUser(null);
            }
        });

        return () => listener.subscription.unsubscribe();
    }, []);

    const login = async (email, password) => {
        const res = await apiClient.post("/api/login", { email, password });
        localStorage.setItem("access_token", res.data.access_token);
        localStorage.setItem("refresh_token", res.data.refresh_token);
        setUser(res.data.user);
        return res.data;
    };

    const register = async (email, password) => {
        const res = await apiClient.post("/api/register", { email, password });
        return res.data;
    };

    const loginWithGoogle = async () => {
        await supabase.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: `${window.location.origin}/dashboard` },
        });
    };

    const loginWithGithub = async () => {
        await supabase.auth.signInWithOAuth({
            provider: "github",
            options: { redirectTo: `${window.location.origin}/dashboard` },
        });
    };

    const logout = () => {
        supabase.auth.signOut();
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        setUser(null);
    };

    return (
        <AuthContext.Provider
            value={{ user, loading, login, register, logout, loginWithGoogle, loginWithGithub }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
