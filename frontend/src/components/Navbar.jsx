import React, { useState, useRef, useEffect } from 'react';
import { Database, LogOut, User, BarChart3, Bot, DatabaseZap, Settings, Bookmark, Bell, Package } from 'lucide-react';
import { useI18n } from '../utils/i18n';

export default function Navbar({ user, onLogout, activeTab, setActiveTab, notifications = {} }) {
  const { lang, changeLanguage, t } = useI18n();
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const panelRef = useRef(null);

  const unreadCount = notifications.unread_count || 0;
  const notifList   = notifications.notifications || [];

  // Close panel when clicking outside
  useEffect(() => {
    const handleOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setShowNotifPanel(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <nav className="bg-slate-900 text-white border-b border-slate-800 px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between shadow-md gap-4">
      {/* Brand logo */}
      <div
        onClick={() => setActiveTab('dashboard')}
        className="flex items-center space-x-3 w-full sm:w-auto cursor-pointer group"
      >
        <div className="bg-indigo-600 p-2 rounded-xl text-white shadow-lg shadow-indigo-500/20 flex-shrink-0 group-hover:scale-105 transition">
          <Database size={22} className="animate-pulse" />
        </div>
        <div>
          <span className="font-bold text-xl tracking-tight bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
            InquireAI
          </span>
          <span className="text-[10px] block text-slate-400 font-semibold tracking-wider uppercase">Firestore Semantic Assistant</span>
        </div>
      </div>

      {/* Main Tabs */}
      {user && (
        <div className="flex bg-slate-950/70 p-1 rounded-2xl border border-slate-800 gap-1 overflow-x-auto max-w-full">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              activeTab === 'dashboard'
                ? 'bg-slate-800 text-white border border-slate-700 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart3 size={14} />
            <span>{t('dashboard')}</span>
          </button>

          <button
            onClick={() => setActiveTab('chatbot')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              activeTab === 'chatbot'
                ? 'bg-indigo-650 text-white shadow-md shadow-indigo-650/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Bot size={14} />
            <span>{t('chatbot')}</span>
          </button>

          <button
            onClick={() => setActiveTab('db_manager')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              activeTab === 'db_manager'
                ? 'bg-slate-800 text-white border border-slate-700 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <DatabaseZap size={14} />
            <span>{t('db_manager')}</span>
          </button>

          <button
            onClick={() => setActiveTab('saved')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              activeTab === 'saved'
                ? 'bg-slate-800 text-white border border-slate-700 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Bookmark size={14} />
            <span>{t('saved_queries')}</span>
          </button>

          {/* Stock Alerts tab */}
          <button
            onClick={() => setActiveTab('stock_alerts')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              activeTab === 'stock_alerts'
                ? 'bg-rose-900/60 text-rose-200 border border-rose-800'
                : 'text-rose-400 hover:text-rose-200'
            }`}
          >
            <Package size={14} />
            <span>{t('stock_alerts')}</span>
            {unreadCount > 0 && (
              <span className="bg-rose-600 text-white text-[9px] font-black px-1.5 py-0.2 rounded-full ml-0.5">
                {unreadCount}
              </span>
            )}
          </button>
        </div>
      )}

      {/* User profile & actions */}
      {user && (
        <div className="flex items-center space-x-3 w-full sm:w-auto justify-end">

          {/* Notification Bell */}
          <div className="relative" ref={panelRef}>
            <button
              onClick={() => setShowNotifPanel(prev => !prev)}
              className={`relative p-2 rounded-xl border transition ${
                unreadCount > 0
                  ? 'bg-slate-800/60 border-rose-900/50 text-rose-400 hover:border-rose-700'
                  : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-white'
              }`}
              title="Notifications"
            >
              <Bell size={15} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-rose-600 text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center animate-pulse">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Dropdown Notification Panel */}
            {showNotifPanel && (
              <div className="absolute right-0 top-11 w-80 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl shadow-slate-950/60 z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800 flex justify-between items-center">
                  <h3 className="font-bold text-slate-100 text-xs">{t('stock_alerts_banner')}</h3>
                  <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded border border-slate-700">{unreadCount} active</span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/60">
                  {notifList.length === 0 ? (
                    <div className="py-8 text-center text-slate-500 text-xs">
                      🟢 All stock levels healthy
                    </div>
                  ) : (
                    notifList.map((n, i) => (
                      <button
                        key={i}
                        onClick={() => { setActiveTab('stock_alerts'); setShowNotifPanel(false); }}
                        className="w-full text-left px-4 py-3 hover:bg-slate-800/50 transition"
                      >
                        <p className={`text-xs font-bold ${n.type === 'critical' ? 'text-rose-300' : 'text-amber-300'}`}>
                          {n.icon} {n.product_name}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{n.message}</p>
                      </button>
                    ))
                  )}
                </div>
                <div className="px-4 py-2.5 border-t border-slate-800">
                  <button
                    onClick={() => { setActiveTab('stock_alerts'); setShowNotifPanel(false); }}
                    className="text-[10px] text-indigo-400 font-bold hover:text-indigo-300 transition"
                  >
                    View full alerts dashboard →
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Language Switcher Dropdown */}
          <div className="relative">
            <select
              value={lang}
              onChange={(e) => changeLanguage(e.target.value)}
              className="bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700/80 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer shadow-sm"
              title="Change Interface Language"
            >
              <option value="en">🇺🇸 EN</option>
              <option value="ta">🇮🇳 தமிழ் (TA)</option>
              <option value="ml">🇮🇳 മലയാളം (ML)</option>
              <option value="hi">🇮🇳 हिन्दी (HI)</option>
              <option value="es">🇪🇸 ES</option>
              <option value="fr">🇫🇷 FR</option>
              <option value="ar">🇸🇦 AR</option>
            </select>
          </div>

          <button
            onClick={() => setActiveTab('profile')}
            className={`flex items-center space-x-2.5 px-3.5 py-1.5 rounded-full border transition ${
              activeTab === 'profile'
                ? 'bg-indigo-950/80 border-indigo-500 text-white'
                : 'bg-slate-800/80 border-slate-700/60 hover:bg-slate-800 text-slate-200'
            }`}
            title="View Profile Details"
          >
            <div className="bg-slate-700 p-1 rounded-full text-slate-300">
              <User size={13} />
            </div>
            <div className="text-left text-xs">
              <span className="font-bold block leading-none">{user.username}</span>
              <span className="text-[9px] text-indigo-300 font-bold uppercase tracking-wider block mt-0.5">
                {user.role}
              </span>
            </div>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`p-2 rounded-xl border transition ${
              activeTab === 'settings'
                ? 'bg-slate-800 text-indigo-400 border-indigo-500'
                : 'bg-slate-800/60 text-slate-400 hover:text-white border-slate-700'
            }`}
            title={t('settings')}
          >
            <Settings size={15} />
          </button>

          <button
            onClick={onLogout}
            className="flex items-center space-x-1.5 bg-slate-800 hover:bg-rose-950/40 hover:text-rose-400 text-slate-300 border border-slate-700 hover:border-rose-900/40 px-3.5 py-1.5 rounded-xl transition font-medium text-xs shadow-sm"
            title={t('logout')}
          >
            <LogOut size={13} />
            <span className="hidden md:inline">{t('logout')}</span>
          </button>
        </div>
      )}
    </nav>
  );
}
