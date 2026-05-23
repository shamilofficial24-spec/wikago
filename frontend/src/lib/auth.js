import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import api from "./api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem("bizdesk_user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem("bizdesk_token"));
  const [businesses, setBusinesses] = useState([]);
  const [activeBusiness, setActiveBusiness] = useState(() => {
    try {
      const raw = localStorage.getItem("bizdesk_active_business");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const setSession = (t, u) => {
    setToken(t);
    setUser(u);
    localStorage.setItem("bizdesk_token", t);
    localStorage.setItem("bizdesk_user", JSON.stringify(u));
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setBusinesses([]);
    setActiveBusiness(null);
    localStorage.removeItem("bizdesk_token");
    localStorage.removeItem("bizdesk_user");
    localStorage.removeItem("bizdesk_active_business");
    localStorage.removeItem("bizdesk_business_id");
  };

  const refreshBusinesses = useCallback(async () => {
    const t = localStorage.getItem("bizdesk_token");
    if (!t) return [];
    try {
      const r = await api.get("/businesses");
      setBusinesses(r.data);
      // If active is missing or invalid, pick first
      const stored = localStorage.getItem("bizdesk_active_business");
      const activeId = stored ? JSON.parse(stored)?.id : null;
      const found = r.data.find((b) => b.id === activeId);
      if (!found && r.data.length > 0) {
        setActive(r.data[0]);
      } else if (found) {
        setActive(found);
      }
      return r.data;
    } catch (e) {
      return [];
    }
  }, []);

  const setActive = (biz) => {
    setActiveBusiness(biz);
    if (biz) {
      localStorage.setItem("bizdesk_active_business", JSON.stringify(biz));
      localStorage.setItem("bizdesk_business_id", biz.id);
    } else {
      localStorage.removeItem("bizdesk_active_business");
      localStorage.removeItem("bizdesk_business_id");
    }
  };

  useEffect(() => {
    (async () => {
      if (token) {
        try {
          await api.get("/auth/me");
          await refreshBusinesses();
        } catch (e) {
          // Invalid token
          logout();
        }
      }
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        businesses,
        activeBusiness,
        loading,
        setSession,
        logout,
        refreshBusinesses,
        setActive,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
