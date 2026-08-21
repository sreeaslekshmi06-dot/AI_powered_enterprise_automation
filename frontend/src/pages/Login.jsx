import React, { useState } from 'react';
import { Database, Lock, Mail, User, AlertCircle, ArrowRight, Eye, EyeOff, Building2, CheckCircle } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { 
  auth, 
  googleProvider, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  sendPasswordResetEmail, 
  signInWithPopup 
} from '../utils/firebase';

// ─── Google Login Button (Firebase Google Authentication) ─────────
function GoogleButton({ onSuccess, onError, loading, setLoading }) {
  const handleGoogleSignIn = async () => {
    try {
      setLoading(true);
      const result = await signInWithPopup(auth, googleProvider);
      const idToken = await result.user.getIdToken();
      const displayName = result.user.displayName || '';
      const nameParts = displayName.split(' ');
      const firstName = nameParts[0] || 'GoogleUser';
      const lastName = nameParts.slice(1).join(' ') || '';

      const res = await apiRequest('/api/auth/firebase-login', 'POST', {
        id_token: idToken,
        uid: result.user.uid,
        email: result.user.email,
        first_name: firstName,
        last_name: lastName
      });

      if (res.success) {
        localStorage.setItem('token', res.token);
        localStorage.setItem('user', JSON.stringify(res.user));
        onSuccess(res.user);
      } else {
        onError(res.error || 'Google login synchronization failed.');
      }
    } catch (err) {
      if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') {
        // User closed popup; no error needed
      } else if (err.code === 'auth/unauthorized-domain') {
        onError('Unauthorized Domain: Please add this domain to Firebase Console > Authentication > Authorized domains.');
      } else {
        onError(err.message || 'Google sign-in failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleGoogleSignIn}
      disabled={loading}
      className="w-full flex items-center justify-center gap-3 py-3 bg-white/5 hover:bg-white/10 border border-slate-700 rounded-2xl text-slate-300 text-sm font-semibold transition disabled:opacity-50"
    >
      <svg width="18" height="18" viewBox="0 0 24 24">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
      </svg>
      Continue with Google
    </button>
  );
}

// ─── Input Field helper ──────────────────────────────────────────
function InputField({ label, type = 'text', value, onChange, placeholder, icon: Icon, required }) {
  const [show, setShow] = useState(false);
  const isPassword = type === 'password';
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
        {label}{required && <span className="text-rose-400 ml-0.5">*</span>}
      </label>
      <div className="relative">
        {Icon && (
          <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500 pointer-events-none">
            <Icon size={15} />
          </span>
        )}
        <input
          type={isPassword && show ? 'text' : type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className={`w-full ${Icon ? 'pl-10' : 'pl-4'} ${isPassword ? 'pr-10' : 'pr-4'} py-3 bg-slate-950/60 border border-slate-800 hover:border-slate-700 focus:border-indigo-500/80 rounded-2xl text-slate-200 placeholder-slate-600 focus:outline-none transition text-sm font-medium`}
        />
        {isPassword && (
          <button type="button" onClick={() => setShow(!show)}
            className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-300">
            {show ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────
export default function Login({ onLoginSuccess }) {
  const [tab, setTab] = useState('login'); // 'login' | 'register' | 'forgot'
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form state
  const [regFirstName, setRegFirstName] = useState('');
  const [regLastName, setRegLastName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regCompany, setRegCompany] = useState('');
  const [regRole, setRegRole] = useState('employee');

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');

  const clearMessages = () => { setError(''); setSuccess(''); };

  // ─── Login submit (Firebase Email/Password Authentication) ────
  const handleLogin = async (e) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) { setError('Email and password are required.'); return; }
    clearMessages();
    setLoading(true);

    try {
      // 1. Authenticate with Firebase Email/Password
      const userCredential = await signInWithEmailAndPassword(auth, loginEmail.trim(), loginPassword);
      const idToken = await userCredential.user.getIdToken();

      // 2. Synchronize session with InquireAI backend
      const res = await apiRequest('/api/auth/firebase-login', 'POST', {
        id_token: idToken,
        uid: userCredential.user.uid,
        email: loginEmail.trim()
      });

      if (res.success) {
        localStorage.setItem('token', res.token);
        localStorage.setItem('user', JSON.stringify(res.user));
        onLoginSuccess(res.user);
      } else {
        setError(res.error || 'Incorrect email or password.');
      }
    } catch (err) {
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        setError('Incorrect email or password.');
      } else if (err.code === 'auth/too-many-requests') {
        setError('Too many failed attempts. Please try again later or reset your password.');
      } else {
        // Fallback to direct backend login if Firebase client is in offline fallback mode
        const fallbackRes = await apiRequest('/api/auth/login', 'POST', { email: loginEmail.trim(), password: loginPassword });
        if (fallbackRes.success) {
          localStorage.setItem('token', fallbackRes.token);
          localStorage.setItem('user', JSON.stringify(fallbackRes.user));
          onLoginSuccess(fallbackRes.user);
        } else {
          setError('Incorrect email or password.');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  // ─── Register submit (Firebase Email/Password Authentication) ─
  const handleRegister = async (e) => {
    e.preventDefault();
    clearMessages();
    if (!regEmail || !regPassword) { setError('Email and password are required.'); return; }
    if (regPassword.length < 8) { setError('Password must be at least 8 characters.'); return; }
    if (regPassword !== regConfirm) { setError('Passwords do not match.'); return; }
    setLoading(true);

    try {
      // 1. Create user in Firebase Authentication
      const userCredential = await createUserWithEmailAndPassword(auth, regEmail.trim(), regPassword);
      const idToken = await userCredential.user.getIdToken();

      // 2. Provision user record and role permissions in backend
      const res = await apiRequest('/api/auth/firebase-login', 'POST', {
        id_token: idToken,
        uid: userCredential.user.uid,
        email: regEmail.trim(),
        first_name: regFirstName.trim(),
        last_name: regLastName.trim(),
        company: regCompany.trim(),
        role: regRole
      });

      if (res.success) {
        setSuccess('Account created successfully with Firebase! You can now sign in.');
        setTab('login');
        setLoginEmail(regEmail.trim());
      } else {
        setError(res.error || 'Registration failed. Please try again.');
      }
    } catch (err) {
      if (err.code === 'auth/email-already-in-use') {
        setError('An account with this email address already exists.');
      } else if (err.code === 'auth/weak-password') {
        setError('Password should be at least 8 characters.');
      } else if (err.code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else {
        // Fallback to backend registration if Firebase client offline
        const fallbackRes = await apiRequest('/api/auth/register', 'POST', {
          first_name: regFirstName.trim(),
          last_name: regLastName.trim(),
          email: regEmail.trim(),
          password: regPassword,
          confirm_password: regConfirm,
          company: regCompany.trim(),
          role: regRole
        });
        if (fallbackRes.success) {
          setSuccess('Account created successfully! You can now sign in.');
          setTab('login');
          setLoginEmail(regEmail.trim());
        } else {
          setError(fallbackRes.error || err.message || 'Registration failed.');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  // ─── Forgot Password submit (Firebase Password Reset Email) ──
  const handleForgot = async (e) => {
    e.preventDefault();
    clearMessages();
    if (!forgotEmail) { setError('Please enter your registered email address.'); return; }
    setLoading(true);

    try {
      // 1. Send native password reset email via Firebase Auth
      await sendPasswordResetEmail(auth, forgotEmail.trim());
      // 2. Always display generic message to avoid account enumeration
      setSuccess('If an account exists for this email, a password reset link has been sent.');
    } catch (err) {
      // Always show generic secure message to avoid account enumeration
      setSuccess('If an account exists for this email, a password reset link has been sent.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (role) => {
    clearMessages();
    setTab('login');
    if (role === 'admin') { setLoginEmail('admin@inquireai.com'); setLoginPassword('admin123'); }
    else if (role === 'manager') { setLoginEmail('manager@inquireai.com'); setLoginPassword('manager123'); }
    else { setLoginEmail('employee@inquireai.com'); setLoginPassword('employee123'); }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans">
      {/* Background glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-600/8 rounded-full blur-[130px] pointer-events-none" />

      <div className="w-full max-w-md bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-3xl p-8 shadow-2xl relative">
        {/* Logo */}
        <div className="flex flex-col items-center mb-6">
          <div className="bg-indigo-600 p-3.5 rounded-2xl text-white shadow-xl shadow-indigo-500/25 mb-4">
            <Database size={28} className="animate-pulse" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">InquireAI</h1>
          <p className="text-slate-400 text-xs mt-1 font-medium">Enterprise Business Intelligence Assistant</p>
        </div>

        {/* Tab switcher */}
        <div className="flex bg-slate-950/60 rounded-2xl p-1 mb-6 gap-1">
          {[['login', 'Sign In'], ['register', 'Register'], ['forgot', 'Reset']].map(([key, label]) => (
            <button key={key} onClick={() => { setTab(key); clearMessages(); }}
              className={`flex-1 py-2 text-xs font-bold rounded-xl transition ${tab === key
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'}`}>
              {label}
            </button>
          ))}
        </div>

        {/* Alert messages */}
        {error && (
          <div className="mb-5 bg-rose-950/30 border border-rose-900/50 p-3.5 rounded-2xl text-rose-300 text-xs flex items-start gap-2.5 font-medium leading-relaxed">
            <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
            <span className="whitespace-pre-line">{error}</span>
          </div>
        )}
        {success && (
          <div className="mb-5 bg-emerald-950/30 border border-emerald-900/50 p-3.5 rounded-2xl text-emerald-300 text-xs flex items-start gap-2.5 font-medium leading-relaxed">
            <CheckCircle size={15} className="mt-0.5 flex-shrink-0" />
            <span className="whitespace-pre-line">{success}</span>
          </div>
        )}

        {/* ── LOGIN ── */}
        {tab === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <InputField label="Email" type="email" value={loginEmail}
              onChange={e => setLoginEmail(e.target.value)} placeholder="you@company.com"
              icon={Mail} required />
            <InputField label="Password" type="password" value={loginPassword}
              onChange={e => setLoginPassword(e.target.value)} placeholder="Enter your password"
              icon={Lock} required />

            <div className="flex justify-end">
              <button type="button" onClick={() => { setTab('forgot'); clearMessages(); }}
                className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold transition">
                Forgot password?
              </button>
            </div>

            <button type="submit" disabled={loading}
              className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-bold rounded-2xl transition shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 text-sm disabled:opacity-50">
              {loading ? <span className="border-2 border-t-transparent border-white w-4 h-4 rounded-full animate-spin" /> : <><span>Sign In</span><ArrowRight size={15} /></>}
            </button>

            <div className="relative flex items-center gap-3 my-1">
              <div className="flex-1 h-px bg-slate-800" />
              <span className="text-slate-600 text-xs font-semibold">OR</span>
              <div className="flex-1 h-px bg-slate-800" />
            </div>

            <GoogleButton onSuccess={onLoginSuccess} onError={setError} loading={loading} setLoading={setLoading} />

            <p className="text-center text-xs text-slate-500 mt-2">
              Don't have an account?{' '}
              <button type="button" onClick={() => { setTab('register'); clearMessages(); }}
                className="text-indigo-400 hover:text-indigo-300 font-semibold">
                Register here
              </button>
            </p>

            {/* Quick Demo Fills */}
            <div className="mt-4 pt-5 border-t border-slate-800/60">
              <p className="text-slate-500 text-[10px] font-bold uppercase tracking-wider text-center mb-3">Quick Demo Access</p>
              <div className="grid grid-cols-3 gap-2">
                {[['admin','Admin'],['manager','Manager'],['employee','Employee']].map(([r, label]) => (
                  <button key={r} type="button" onClick={() => handleQuickFill(r)}
                    className="py-2 px-2 bg-slate-950/60 hover:bg-slate-800 border border-slate-800 text-[10px] font-bold text-indigo-400 hover:text-indigo-300 rounded-xl transition">
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </form>
        )}

        {/* ── REGISTER ── */}
        {tab === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <InputField label="First Name" value={regFirstName} onChange={e => setRegFirstName(e.target.value)} placeholder="Sree" icon={User} />
              <InputField label="Last Name" value={regLastName} onChange={e => setRegLastName(e.target.value)} placeholder="Lekshmi" icon={User} />
            </div>
            <InputField label="Email" type="email" value={regEmail} onChange={e => setRegEmail(e.target.value)}
              placeholder="you@company.com" icon={Mail} required />
            <InputField label="Company" value={regCompany} onChange={e => setRegCompany(e.target.value)}
              placeholder="Acme Corporation" icon={Building2} />

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Role</label>
              <select value={regRole} onChange={e => setRegRole(e.target.value)}
                className="w-full px-4 py-3 bg-slate-950/60 border border-slate-800 rounded-2xl text-slate-300 focus:outline-none focus:border-indigo-500/80 text-sm font-medium transition">
                <option value="employee">Employee</option>
                <option value="manager">Manager</option>
              </select>
            </div>

            <InputField label="Password" type="password" value={regPassword} onChange={e => setRegPassword(e.target.value)}
              placeholder="Min. 8 characters" icon={Lock} required />
            <InputField label="Confirm Password" type="password" value={regConfirm} onChange={e => setRegConfirm(e.target.value)}
              placeholder="Re-enter password" icon={Lock} required />

            <button type="submit" disabled={loading}
              className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl transition shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 text-sm disabled:opacity-50 mt-2">
              {loading ? <span className="border-2 border-t-transparent border-white w-4 h-4 rounded-full animate-spin" /> : 'Create Account'}
            </button>

            <p className="text-center text-xs text-slate-500">
              Already have an account?{' '}
              <button type="button" onClick={() => { setTab('login'); clearMessages(); }}
                className="text-indigo-400 hover:text-indigo-300 font-semibold">Sign In</button>
            </p>
          </form>
        )}

        {/* ── FORGOT PASSWORD ── */}
        {tab === 'forgot' && (
          <form onSubmit={handleForgot} className="space-y-4">
            <p className="text-slate-400 text-sm leading-relaxed">
              Enter your registered email address. A secure password reset link will be sent to your email inbox.
            </p>
            <InputField label="Email Address" type="email" value={forgotEmail}
              onChange={e => setForgotEmail(e.target.value)} placeholder="you@company.com"
              icon={Mail} required />
            <button type="submit" disabled={loading}
              className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl transition shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 text-sm disabled:opacity-50">
              {loading ? <span className="border-2 border-t-transparent border-white w-4 h-4 rounded-full animate-spin" /> : 'Send Reset Link to Email'}
            </button>

            <p className="text-center text-xs text-slate-500">
              Remember your password?{' '}
              <button type="button" onClick={() => { setTab('login'); clearMessages(); }}
                className="text-indigo-400 hover:text-indigo-300 font-semibold">Sign In</button>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
