import React, { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/lib/auth";
import ProtectedRoute from "@/components/ProtectedRoute";
import AppShell from "@/components/AppShell";

import Login from "@/pages/Login";
import Signup from "@/pages/Signup";
import AuthCallback from "@/pages/AuthCallback";
import Onboarding from "@/pages/Onboarding";

import Dashboard from "@/pages/Dashboard";
import Entries from "@/pages/Entries";
import AddOrder from "@/pages/AddOrder";
import Inventory from "@/pages/Inventory";
import Analytics from "@/pages/Analytics";
import Settings from "@/pages/Settings";
import Purchases from "@/pages/Purchases";
import Remittances from "@/pages/Remittances";
import Finance from "@/pages/Finance";
import MiscEntries from "@/pages/MiscEntries";
import POS from "@/pages/POS";

function Shell({ Page }) {
  return (
    <ProtectedRoute>
      <AppShell>
        <Page />
      </AppShell>
    </ProtectedRoute>
  );
}

export default function App() {
  useEffect(() => {
    if (localStorage.getItem("wikago_theme") === "dark") {
      document.documentElement.classList.add("dark");
    }
  }, []);

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/onboarding" element={<ProtectedRoute requireBusiness={false}><Onboarding /></ProtectedRoute>} />

          <Route path="/" element={<Shell Page={Dashboard} />} />
          <Route path="/entries" element={<Shell Page={Entries} />} />
          <Route path="/add" element={<Shell Page={AddOrder} />} />
          <Route path="/inventory" element={<Shell Page={Inventory} />} />
          <Route path="/analytics" element={<Shell Page={Analytics} />} />
          <Route path="/settings" element={<Shell Page={Settings} />} />
          <Route path="/purchases" element={<Shell Page={Purchases} />} />
          <Route path="/remittances" element={<Shell Page={Remittances} />} />
          <Route path="/finance" element={<Shell Page={Finance} />} />
          <Route path="/misc" element={<Shell Page={MiscEntries} />} />
          <Route path="/pos" element={<Shell Page={POS} />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
