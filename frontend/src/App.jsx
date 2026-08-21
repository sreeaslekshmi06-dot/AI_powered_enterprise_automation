import React, { useState, useEffect } from 'react';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ResetPasswordPage from './pages/ResetPasswordPage';
import { auth, signOut } from './utils/firebase';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Check if this is a password reset URL: /reset-password?token=xxx or hash/query
  const isResetPage = window.location.pathname.startsWith('/reset-password') ||
    window.location.search.includes('token=') ||
    window.location.hash.includes('token=');

  useEffect(() => {
    if (isResetPage) { setLoading(false); return; }
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (savedToken && savedUser) {
      try { setUser(JSON.parse(savedUser)); } catch {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    }
    setLoading(false);

    const handleUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  const handleLoginSuccess = (profile) => setUser(profile);

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center">
        <div className="border-2 border-t-transparent border-indigo-500 w-8 h-8 rounded-full animate-spin mb-4" />
        <span className="text-xs font-semibold uppercase tracking-widest text-slate-500">Loading...</span>
      </div>
    );
  }

  // Password reset page
  if (isResetPage) {
    return <ResetPasswordPage onSuccess={() => { window.location.href = '/'; }} />;
  }

  return user
    ? <Dashboard user={user} onLogout={handleLogout} />
    : <Login onLoginSuccess={handleLoginSuccess} />;
}
