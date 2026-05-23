import React, { useEffect, useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { LogIn, Mail, Lock, Loader2, ArrowRight } from "lucide-react";

const AUTH_BG = "https://static.prod-images.emergentagent.com/jobs/f95e1a4b-3840-4020-b7ac-62139ef71840/images/8bf10fe4eaa99da161c72436a9a622fccdc27e9725b9d9b0f0df3d08abb2967e.png";

export default function Login() {
  const { setSession, refreshBusinesses, user, businesses, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Only auto-redirect if user is already logged in on page load (not during fresh login)
    if (!authLoading && user) {
      navigate(businesses.length === 0 ? "/onboarding" : "/", { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const r = await api.post("/auth/login", { email, password });
      setSession(r.data.token, r.data.user);
      const biz = await refreshBusinesses();
      navigate(biz.length === 0 ? "/onboarding" : "/");
    } catch (err) {
      setError(err.response?.data?.detail || "Could not sign in");
    } finally {
      setLoading(false);
    }
  };

  const googleSignIn = () => {
    // Redirect to Emergent's Google auth; after success, it returns to /auth/callback with #session_id=...
    const redirect = encodeURIComponent(`${window.location.origin}/auth/callback`);
    window.location.href = `https://auth.emergentagent.com/?redirect=${redirect}`;
  };

  return (
    <div className="min-h-screen relative bg-[#0F172A] flex items-center justify-center px-4 py-10">
      <div className="absolute inset-0 opacity-50">
        <img src={AUTH_BG} alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0F172A]/30 via-[#0F172A]/60 to-[#0F172A]" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="text-white mb-6 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[10px] uppercase tracking-[0.25em] font-bold mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse-soft" />
            Built for India · COD-first
          </div>
          <h1 className="font-heading font-extrabold text-4xl tracking-tighter">BizDesk</h1>
          <p className="text-white/70 mt-1 text-sm">All-in-one business management for sellers</p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-6 shadow-2xl shadow-black/40">
          <h2 className="font-heading font-bold text-2xl">Welcome back</h2>
          <p className="text-sm text-muted-foreground mt-1">Sign in to continue managing your business.</p>

          <button
            type="button"
            onClick={googleSignIn}
            data-testid="google-signin-button"
            className="mt-5 w-full h-12 rounded-lg border border-border bg-card hover:bg-muted transition flex items-center justify-center gap-3 font-semibold active:scale-[0.98]"
          >
            <svg width="20" height="20" viewBox="0 0 48 48">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8a12 12 0 1 1 0-24c3 0 5.7 1.1 7.8 3l5.7-5.7C33.7 6.1 29 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20c11 0 19.6-8 19.6-20 0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 16 18.9 13 24 13c3 0 5.7 1.1 7.8 3l5.7-5.7C33.7 6.1 29 4 24 4 16.3 4 9.6 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c4.9 0 9.4-1.9 12.7-5l-5.9-4.8c-1.9 1.3-4.3 2.2-6.8 2.2-5.2 0-9.6-3.3-11.2-8l-6.5 5C9.5 39.6 16.3 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.4l5.9 4.8c-.4.3 6.5-4.8 6.5-14.2 0-1.3-.1-2.4-.4-3.5z" />
            </svg>
            Continue with Google
          </button>

          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
            <div className="flex-1 h-px bg-border" />
            <span className="uppercase tracking-widest font-bold">or</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3" data-testid="login-form">
            <div className="relative">
              <Mail className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                data-testid="login-email-input"
                className="w-full h-12 pl-10 pr-3 rounded-lg border border-input bg-card text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
              />
            </div>
            <div className="relative">
              <Lock className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                data-testid="login-password-input"
                className="w-full h-12 pl-10 pr-3 rounded-lg border border-input bg-card text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
              />
            </div>

            {error ? (
              <div className="rounded-lg bg-loss-soft text-loss text-sm px-3 py-2 font-medium" data-testid="login-error">{error}</div>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              data-testid="login-submit"
              className="w-full h-12 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              Sign in
            </button>
          </form>

          <div className="mt-5 text-sm text-center text-muted-foreground">
            New to BizDesk?{" "}
            <Link to="/signup" data-testid="link-signup" className="text-primary font-semibold inline-flex items-center gap-1">
              Create an account <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        <div className="text-white/50 text-xs text-center mt-4">
          By continuing you agree to our terms & privacy policy.
        </div>
      </div>
    </div>
  );
}
