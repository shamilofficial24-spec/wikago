import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { Loader2 } from "lucide-react";

export default function AuthCallback() {
  const { setSession, refreshBusinesses } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    (async () => {
      const hash = window.location.hash || "";
      const params = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
      const sessionId = params.get("session_id");
      if (!sessionId) {
        navigate("/login");
        return;
      }
      try {
        const r = await api.post("/auth/google", { session_id: sessionId });
        setSession(r.data.token, r.data.user);
        const biz = await refreshBusinesses();
        navigate(biz.length === 0 ? "/onboarding" : "/");
      } catch (e) {
        console.error("google auth failed", e);
        navigate("/login");
      }
    })();
  }, []);

  return (
    <div className="min-h-screen grid place-items-center bg-background">
      <div className="flex items-center gap-2 text-muted-foreground text-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        Completing sign-in…
      </div>
    </div>
  );
}
