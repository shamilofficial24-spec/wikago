import React from "react";
import TopHeader from "./TopHeader";
import BottomNav from "./BottomNav";

export default function AppShell({ children }) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <TopHeader />
      <main className="flex-1 max-w-screen-md w-full mx-auto px-4 pt-4 pb-28 md:pb-8">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
