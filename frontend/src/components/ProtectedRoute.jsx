import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";

export default function ProtectedRoute({ children, requireBusiness = true }) {
  const { user, loading, activeBusiness, businesses } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-background">
        <div className="text-muted-foreground text-sm animate-pulse-soft">Loading BizDesk…</div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (requireBusiness && businesses.length === 0) return <Navigate to="/onboarding" replace />;
  if (requireBusiness && !activeBusiness) return <Navigate to="/onboarding" replace />;
  return children;
}
