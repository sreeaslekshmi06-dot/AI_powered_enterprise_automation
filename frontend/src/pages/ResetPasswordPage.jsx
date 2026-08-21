import React, { useState, useEffect } from 'react';
import { Lock, CheckCircle, AlertCircle, ArrowLeft, Eye, EyeOff, ShieldCheck, RefreshCw } from 'lucide-react';
import { apiRequest } from '../utils/api';

export default function ResetPasswordPage() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token') || '';

  const [checking, setChecking] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [accountEmail, setAccountEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  // Validate token with backend on initial load
  useEffect(() => {
    if (!token) {
      setError('This password reset link is invalid or has expired. Please request a new one.');
      setChecking(false);
      return;
    }

    apiRequest(`/api/auth/verify-reset-token?token=${encodeURIComponent(token)}`, 'GET')
      .then(res => {
        setChecking(false);
        if (res.valid) {
          setTokenValid(true);
          setAccountEmail(res.email || '');
        } else {
          setTokenValid(false);
          setError(res.error || 'This password reset link is invalid or has expired. Please request a new one.');
        }
      })
      .catch(() => {
        setChecking(false);
        setTokenValid(false);
        setError('This password reset link is invalid or has expired. Please request a new one.');
      });
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!password || !confirm) {
      setError('Please fill in all fields.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    const res = await apiRequest('/api/auth/reset-password', 'POST', { token, password });
    setLoading(false);

    if (res.success) {
      setSuccess(res.message || 'Password reset successfully! Redirecting to Sign In...');
      // Clear token from URL so it cannot be re-used
      window.history.replaceState({}, document.title, '/');
      setTimeout(() => {
        window.location.href = '/';
      }, 2000);
    } else {
      setError(res.error || 'This password reset link is invalid or has expired. Please request a new one.');
      setTokenValid(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 font-sans text-slate-100 relative overflow-hidden">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[130px] pointer-events-none" />

      <div className="w-full max-w-md bg-slate-900/70 backdrop-blur-xl border border-slate-800 rounded-3xl p-8 shadow-2xl relative">
        <div className="text-center mb-6">
          <div className="inline-flex bg-indigo-600 p-3.5 rounded-2xl mb-3 shadow-lg shadow-indigo-500/20">
            <Lock size={26} className="text-white" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Reset Password</h1>
          {accountEmail && (
            <p className="text-slate-400 text-xs mt-1 font-medium">
              for <span className="text-indigo-400 font-semibold">{accountEmail}</span>
            </p>
          )}
        </div>

        {/* Checking state */}
        {checking && (
          <div className="py-8 text-center space-y-3">
            <RefreshCw className="animate-spin text-indigo-400 mx-auto" size={28} />
            <p className="text-slate-400 text-xs">Verifying your secure reset link...</p>
          </div>
        )}

        {/* Error message */}
        {!checking && error && (
          <div className="mb-5 bg-rose-950/30 border border-rose-900/50 p-4 rounded-2xl text-rose-300 text-xs flex items-start gap-2.5 leading-relaxed font-medium">
            <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Success message */}
        {success && (
          <div className="mb-5 bg-emerald-950/30 border border-emerald-900/50 p-4 rounded-2xl text-emerald-300 text-xs flex items-start gap-2.5 leading-relaxed font-medium">
            <CheckCircle size={16} className="mt-0.5 flex-shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Password reset form (only shown when token is valid and not yet reset) */}
        {!checking && tokenValid && !success && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">New Password</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500 pointer-events-none">
                  <Lock size={15} />
                </span>
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  required
                  className="w-full pl-10 pr-10 py-3 bg-slate-950/60 border border-slate-800 focus:border-indigo-500/80 rounded-2xl text-slate-200 placeholder-slate-600 focus:outline-none transition text-sm font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-300"
                >
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Confirm New Password</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500 pointer-events-none">
                  <ShieldCheck size={15} />
                </span>
                <input
                  type="password"
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  placeholder="Re-enter password"
                  required
                  className="w-full pl-10 pr-4 py-3 bg-slate-950/60 border border-slate-800 focus:border-indigo-500/80 rounded-2xl text-slate-200 placeholder-slate-600 focus:outline-none transition text-sm font-medium"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-bold rounded-2xl transition shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 text-sm disabled:opacity-50 mt-2"
            >
              {loading ? <span className="border-2 border-t-transparent border-white w-4 h-4 rounded-full animate-spin" /> : 'Set New Password'}
            </button>
          </form>
        )}

        <button
          onClick={() => { window.location.href = '/'; }}
          className="mt-5 w-full flex items-center justify-center gap-2 text-xs text-slate-500 hover:text-slate-300 transition font-semibold"
        >
          <ArrowLeft size={13} /> Back to Sign In
        </button>
      </div>
    </div>
  );
}
