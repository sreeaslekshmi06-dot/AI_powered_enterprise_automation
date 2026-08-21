import React, { useState, useEffect, useRef } from 'react';
import {
  Send, Mic, MicOff, Volume2, VolumeX, Loader2, Sparkles, Bot, User,
  Trash2, Code2, Database, Plus, MessageSquare, Pin, Edit2, Check, X,
  ChevronLeft, ChevronRight, Terminal
} from 'lucide-react';

// ─── SQL Learning Panel (inline) ────────────────────────────────────────────
function SqlPanel({ sql }) {
  const [showLearn, setShowLearn] = useState(false);
  if (!sql) return null;

  const sqlUpper = sql.toUpperCase();
  const clauseDefs = [
    { kw: 'SELECT',   color: 'indigo', desc: 'Picks which columns to return.' },
    { kw: 'FROM',     color: 'violet', desc: 'Specifies the source table.' },
    { kw: 'WHERE',    color: 'amber',  desc: 'Filters rows by a condition.' },
    { kw: 'JOIN',     color: 'sky',    desc: 'Merges two tables on a matching column.' },
    { kw: 'GROUP BY', color: 'teal',   desc: 'Groups rows so aggregates (SUM/COUNT) apply per group.' },
    { kw: 'ORDER BY', color: 'emerald',desc: 'Sorts results ascending or descending.' },
    { kw: 'LIMIT',    color: 'rose',   desc: 'Caps the number of rows returned.' },
  ].filter(c => sqlUpper.includes(c.kw));

  const colorMap = {
    indigo:  'bg-indigo-950/50 border-indigo-800/40 text-indigo-200',
    violet:  'bg-violet-950/50 border-violet-800/40 text-violet-200',
    amber:   'bg-amber-950/50  border-amber-800/40  text-amber-200',
    sky:     'bg-sky-950/50    border-sky-800/40    text-sky-200',
    teal:    'bg-teal-950/50   border-teal-800/40   text-teal-200',
    emerald: 'bg-emerald-950/50 border-emerald-800/40 text-emerald-200',
    rose:    'bg-rose-950/50   border-rose-800/40   text-rose-200',
  };

  return (
    <div className="mt-3 rounded-xl overflow-hidden border border-slate-800">
      {/* SQL block */}
      <div className="bg-slate-950 px-3 py-1.5 flex justify-between items-center border-b border-slate-800">
        <span className="text-[9px] uppercase font-bold text-slate-500 tracking-widest flex items-center gap-1.5">
          <Database size={11} className="text-indigo-400" /> Generated SQL
        </span>
        <button
          onClick={() => setShowLearn(p => !p)}
          className="text-[9px] text-slate-400 hover:text-indigo-300 font-bold flex items-center gap-1 transition"
        >
          <Terminal size={10} />
          {showLearn ? 'Hide' : 'Learn SQL'}
        </button>
      </div>
      <pre className="bg-slate-950 px-3 py-2.5 text-indigo-300 font-mono text-[11px] overflow-x-auto whitespace-pre-wrap leading-relaxed">
        {sql}
      </pre>
      {showLearn && clauseDefs.length > 0 && (
        <div className="bg-slate-950/80 border-t border-slate-800 p-3 space-y-2">
          <p className="text-[9px] uppercase font-bold text-slate-500 tracking-widest">📚 SQL Clause Breakdown</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {clauseDefs.map(c => (
              <div key={c.kw} className={`rounded-lg border px-2.5 py-1.5 ${colorMap[c.color]}`}>
                <span className="font-mono font-bold text-[10px]">{c.kw}</span>
                <span className="text-[10px] text-slate-400 ml-2">{c.desc}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Message bubble ──────────────────────────────────────────────────────────
function MessageBubble({ msg, showSql, onToggleSql }) {
  const isBot = msg.sender === 'bot';
  return (
    <div className={`flex gap-3 max-w-3xl ${isBot ? '' : 'ml-auto flex-row-reverse'}`}>
      <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 border ${
        isBot ? 'bg-slate-800 border-slate-700 text-indigo-400' : 'bg-indigo-600 border-indigo-500 text-white'
      }`}>
        {isBot ? <Bot size={16} /> : <User size={16} />}
      </div>

      <div className="space-y-1 min-w-0">
        <div className={`p-4 rounded-2xl text-sm leading-relaxed border shadow-md ${
          isBot
            ? msg.isError
              ? 'bg-rose-950/15 border-rose-900/30 text-rose-300'
              : 'bg-slate-900 border-slate-800 text-slate-200'
            : 'bg-indigo-600/10 border-indigo-500/25 text-indigo-100'
        }`}>
          {msg.text.split('\n').map((line, idx) => (
            <p key={idx} className={idx > 0 ? 'mt-2' : ''}>
              {line.split('**').map((part, pIdx) =>
                pIdx % 2 === 1 ? <strong key={pIdx} className="text-white font-bold">{part}</strong> : part
              )}
            </p>
          ))}

          {/* SQL + Learning */}
          {msg.sql && isBot && !msg.isError && (
            <>
              <button
                onClick={() => onToggleSql(msg.id)}
                className="mt-3 text-[10px] text-slate-400 hover:text-indigo-300 font-bold flex items-center gap-1 transition"
              >
                <Terminal size={11} />
                {showSql ? 'Hide SQL Query' : 'View SQL Query'}
              </button>
              {showSql && <SqlPanel sql={msg.sql} />}
            </>
          )}

          {/* Business Insights */}
          {msg.insights && msg.insights.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-800 space-y-2">
              <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Business Insights:</p>
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-350">
                {msg.insights.map((insight, i) => (
                  <li key={i}>
                    {insight.split('**').map((part, pIdx) =>
                      pIdx % 2 === 1 ? <strong key={pIdx} className="text-white font-semibold">{part}</strong> : part
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className={`text-[10px] font-semibold text-slate-500 px-1 ${!isBot ? 'text-right' : ''}`}>
          {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
    </div>
  );
}

// ─── Main ChatbotView ────────────────────────────────────────────────────────
export default function ChatbotView({ user, onQueryExecuted, loading: externalLoading }) {
  // Conversation sessions: [{id, title, pinned, messages:[]}]
  const createWelcomeMsg = () => ({
    id: 'welcome',
    sender: 'bot',
    text: `Hello ${user.username}! I am your AI Business Assistant. Ask me any business question in plain English — I will query the database and return tables, charts, and insights. I also remember context within a conversation, so you can ask follow-up questions!`,
    timestamp: new Date(),
  });

  const newSession = (title = 'New Chat') => ({
    id: Date.now().toString(),
    title,
    pinned: false,
    messages: [createWelcomeMsg()],
    context: [], // conversation history for follow-up context
    createdAt: new Date(),
  });

  const [sessions, setSessions] = useState([newSession()]);
  const [activeSessionId, setActiveSessionId] = useState(sessions[0].id);
  const [inputVal, setInputVal] = useState('');
  const [localLoading, setLocalLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [showSidebar, setShowSidebar] = useState(true);
  const [openSqlIds, setOpenSqlIds] = useState(new Set());
  const [editingSessionId, setEditingSessionId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  const activeSession = sessions.find(s => s.id === activeSessionId) || sessions[0];
  const messages = activeSession?.messages || [];

  // Suggested prompts
  const suggestedPrompts = user.role === 'manager' ? [
    'Show top 5 selling products.',
    'Which region has the highest sales?',
    'Show monthly sales trend.',
    'Which products need restocking?',
    'Compare North and South region sales.',
    'Which top-selling products have low stock?',
  ] : [
    'List all product categories and prices.',
    'Show items with stock under 20.',
    'List products in Electronics category.',
    'What are our most expensive products?',
  ];

  // Speech recognition setup
  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      const rec = new SR();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'en-US';
      rec.onstart = () => setIsListening(true);
      rec.onresult = e => setInputVal(e.results[0][0].transcript);
      rec.onerror  = () => setIsListening(false);
      rec.onend    = () => setIsListening(false);
      recognitionRef.current = rec;
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, localLoading]);

  const toggleSql = (msgId) => {
    setOpenSqlIds(prev => {
      const n = new Set(prev);
      n.has(msgId) ? n.delete(msgId) : n.add(msgId);
      return n;
    });
  };

  const speak = (text) => {
    if (isMuted || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.0; u.pitch = 1.0;
    const voices = window.speechSynthesis.getVoices();
    const v = voices.find(v => v.lang.startsWith('en') && v.name.includes('Google')) || voices.find(v => v.lang.startsWith('en'));
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  };

  const updateSession = (id, updater) => {
    setSessions(prev => prev.map(s => s.id === id ? { ...s, ...updater(s) } : s));
  };

  const handleNewChat = () => {
    const s = newSession();
    setSessions(prev => [s, ...prev]);
    setActiveSessionId(s.id);
    setInputVal('');
  };

  const handleDeleteSession = (id) => {
    setSessions(prev => {
      const next = prev.filter(s => s.id !== id);
      if (activeSessionId === id && next.length > 0) setActiveSessionId(next[0].id);
      if (next.length === 0) {
        const s = newSession();
        setActiveSessionId(s.id);
        return [s];
      }
      return next;
    });
  };

  const handlePinSession = (id) => {
    setSessions(prev => prev.map(s => s.id === id ? { ...s, pinned: !s.pinned } : s));
  };

  const startEditTitle = (s) => { setEditingSessionId(s.id); setEditTitle(s.title); };
  const saveEditTitle = (id) => {
    if (editTitle.trim()) updateSession(id, () => ({ title: editTitle.trim() }));
    setEditingSessionId(null);
  };

  const handleSend = async (e, textOverride = null) => {
    if (e) e.preventDefault();
    const queryText = textOverride || inputVal;
    if (!queryText.trim() || localLoading || externalLoading) return;

    const userMsg = {
      id: Date.now().toString(),
      sender: 'user',
      text: queryText,
      timestamp: new Date(),
    };

    // Auto-title the session on first real message
    if (messages.filter(m => m.sender === 'user').length === 0) {
      const autoTitle = queryText.length > 40 ? queryText.slice(0, 40) + '…' : queryText;
      updateSession(activeSessionId, () => ({ title: autoTitle }));
    }

    updateSession(activeSessionId, s => ({ messages: [...s.messages, userMsg] }));
    setInputVal('');
    setLocalLoading(true);

    try {
      const response = await onQueryExecuted(queryText);
      setLocalLoading(false);

      if (response && response.success) {
        const isChat = response.is_conversational || (!response.sql && (!response.data || response.data.length === 0));
        const rowCount = response.data ? response.data.length : 0;
        
        let messageText = "";
        if (isChat) {
          messageText = response.response_text || response.explanation || "How can I help you with your business data today?";
        } else if (rowCount === 1) {
          messageText = response.insights?.[0] || response.explanation || `Query executed! Returned 1 record.`;
        } else {
          messageText = `Here is the data for **"${queryText}"** (${rowCount} records retrieved from Firestore):`;
        }

        const botMsg = {
          id: (Date.now() + 1).toString(),
          sender: 'bot',
          text: messageText,
          timestamp: new Date(),
          sql: response.sql,
          insights: isChat ? [] : (rowCount === 1 ? (response.insights || []).slice(1) : (response.insights || [])),
        };
        updateSession(activeSessionId, s => ({
          messages: [...s.messages, botMsg],
          // Store last user+bot exchange as context for follow-ups
          context: [...(s.context || []).slice(-6), { role: 'user', content: queryText, sql: response.sql }, { role: 'assistant', content: messageText }],
        }));

        if (isChat) {
          speak(messageText.replace(/[\*\#\_]/g, ''));
        } else if (response.insights && response.insights.length > 0) {
          speak(response.insights[0].replace(/[\*\#\_]/g, ''));
        } else {
          speak(`Retrieved ${rowCount} records.`);
        }
      } else {
        const errorText = response?.error || 'Failed to execute query.';
        updateSession(activeSessionId, s => ({
          messages: [...s.messages, {
            id: (Date.now() + 1).toString(),
            sender: 'bot',
            text: `⚠️ **Query Notice:** ${errorText}`,
            timestamp: new Date(),
            isError: true,
            sql: response?.sql,
          }],
        }));
        speak('Notice: ' + errorText.replace(/[\*\#\_]/g, ''));
      }
    } catch (err) {
      setLocalLoading(false);
      updateSession(activeSessionId, s => ({
        messages: [...s.messages, {
          id: (Date.now() + 1).toString(),
          sender: 'bot',
          text: `Backend connection error: ${err.message}`,
          timestamp: new Date(),
          isError: true,
        }],
      }));
    }
  };

  // Sort sessions: pinned first, then by createdAt desc
  const sortedSessions = [...sessions].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  // Date-group sessions for history sidebar
  const groupByDate = (items) => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
    const groups = {};
    for (const s of items) {
      const d = new Date(s.createdAt);
      const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const label = s.pinned ? '📌 Pinned' : day >= today ? 'Today' : day >= yesterday ? 'Yesterday' : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
      if (!groups[label]) groups[label] = [];
      groups[label].push(s);
    }
    const order = ['📌 Pinned', 'Today', 'Yesterday'];
    return Object.keys(groups)
      .sort((a, b) => {
        const ai = order.indexOf(a), bi = order.indexOf(b);
        if (ai >= 0 && bi >= 0) return ai - bi;
        if (ai >= 0) return -1;
        if (bi >= 0) return  1;
        return new Date(b) - new Date(a);
      })
      .map(label => ({ label, items: groups[label] }));
  };

  const sessionGroups = groupByDate(sortedSessions);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden flex h-[calc(100vh-140px)] shadow-2xl">

      {/* ── Conversation History Sidebar ─────────────── */}
      {showSidebar && (
        <div className="w-64 flex-shrink-0 bg-slate-950/60 border-r border-slate-800 flex flex-col">
          {/* Sidebar Header */}
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-300">AI Assistant</h3>
            <button
              onClick={() => setShowSidebar(false)}
              className="text-slate-500 hover:text-slate-300 transition"
            >
              <ChevronLeft size={16} />
            </button>
          </div>

          {/* New Chat Button */}
          <div className="p-3 border-b border-slate-800">
            <button
              onClick={handleNewChat}
              className="w-full flex items-center gap-2 bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 border border-indigo-800/40 px-3 py-2 rounded-xl text-xs font-bold transition"
            >
              <Plus size={14} />
              <span>New Chat</span>
            </button>
          </div>

          {/* Sessions list */}
          <div className="flex-1 overflow-y-auto p-2 space-y-4">
            {sessionGroups.map(group => (
              <div key={group.label}>
                <p className="text-[9px] uppercase font-black text-slate-600 tracking-widest px-2 mb-1.5">{group.label}</p>
                <div className="space-y-0.5">
                  {group.items.map(session => (
                    <div
                      key={session.id}
                      className={`group relative rounded-xl transition ${
                        activeSessionId === session.id
                          ? 'bg-indigo-650/20 border border-indigo-500/30'
                          : 'hover:bg-slate-800/60 border border-transparent'
                      }`}
                    >
                      {editingSessionId === session.id ? (
                        <div className="flex items-center gap-1 p-2">
                          <input
                            autoFocus
                            value={editTitle}
                            onChange={e => setEditTitle(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') saveEditTitle(session.id); if (e.key === 'Escape') setEditingSessionId(null); }}
                            className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-indigo-500"
                          />
                          <button onClick={() => saveEditTitle(session.id)} className="text-emerald-400 hover:text-emerald-300"><Check size={12} /></button>
                          <button onClick={() => setEditingSessionId(null)} className="text-rose-400 hover:text-rose-300"><X size={12} /></button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setActiveSessionId(session.id)}
                          className="w-full text-left px-3 py-2 rounded-xl"
                        >
                          <p className={`text-[11px] font-semibold leading-snug truncate ${
                            activeSessionId === session.id ? 'text-indigo-200' : 'text-slate-400'
                          }`}>
                            {session.pinned && <span className="mr-1">📌</span>}
                            {session.title}
                          </p>
                          <p className="text-[9px] text-slate-600 mt-0.5">
                            {session.messages.filter(m => m.sender === 'user').length} message{session.messages.filter(m => m.sender === 'user').length !== 1 ? 's' : ''}
                          </p>
                        </button>
                      )}

                      {/* Action buttons (show on hover) */}
                      {editingSessionId !== session.id && (
                        <div className="absolute right-1 top-1/2 -translate-y-1/2 hidden group-hover:flex items-center gap-0.5 bg-slate-900 border border-slate-700 rounded-lg p-0.5">
                          <button onClick={() => handlePinSession(session.id)} className={`p-1 rounded transition ${session.pinned ? 'text-indigo-400' : 'text-slate-500 hover:text-slate-300'}`} title="Pin">
                            <Pin size={10} />
                          </button>
                          <button onClick={() => startEditTitle(session)} className="p-1 rounded text-slate-500 hover:text-slate-300 transition" title="Rename">
                            <Edit2 size={10} />
                          </button>
                          <button onClick={() => handleDeleteSession(session.id)} className="p-1 rounded text-slate-500 hover:text-rose-400 transition" title="Delete">
                            <Trash2 size={10} />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Chat area ───────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Chat header */}
        <div className="bg-slate-850 px-4 py-3 border-b border-slate-800 flex justify-between items-center gap-2">
          <div className="flex items-center gap-2">
            {!showSidebar && (
              <button onClick={() => setShowSidebar(true)} className="text-slate-400 hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-800 transition">
                <ChevronRight size={15} />
              </button>
            )}
            <div className="w-8 h-8 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Bot size={18} className="animate-pulse" />
            </div>
            <div>
              <h3 className="font-bold text-slate-100 text-sm flex items-center gap-1.5">
                <span className="truncate max-w-48">{activeSession?.title || 'AI Assistant'}</span>
                <span className="flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
              </h3>
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                Context: {(activeSession?.context || []).length / 2} prior exchanges
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsMuted(!isMuted)}
              className={`p-2 rounded-xl border transition text-xs font-semibold flex items-center gap-1 ${
                !isMuted ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-750 text-slate-400 hover:text-slate-200'
              }`}
            >
              {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              <span className="hidden sm:inline">Voice: {!isMuted ? 'ON' : 'OFF'}</span>
            </button>

            <button
              onClick={handleNewChat}
              className="p-2 rounded-xl bg-slate-800 hover:bg-indigo-950/40 text-slate-400 hover:text-indigo-400 border border-slate-750 hover:border-indigo-900/30 transition text-xs font-semibold flex items-center gap-1"
              title="New Chat"
            >
              <Plus size={14} />
              <span className="hidden sm:inline">New Chat</span>
            </button>

            <button
              onClick={() => updateSession(activeSessionId, s => ({ messages: [createWelcomeMsg()], context: [] }))}
              className="p-2 rounded-xl bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 border border-slate-750 hover:border-rose-900/30 transition text-xs font-semibold flex items-center gap-1"
              title="Clear current chat"
            >
              <Trash2 size={14} />
              <span className="hidden sm:inline">Clear</span>
            </button>
          </div>
        </div>

        {/* Suggested prompts strip */}
        <div className="bg-slate-950/80 px-4 py-2 border-b border-slate-850 flex items-center gap-2 overflow-x-auto">
          <Sparkles size={13} className="text-indigo-400 flex-shrink-0" />
          <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider flex-shrink-0">Try asking:</span>
          <div className="flex gap-2 flex-nowrap">
            {suggestedPrompts.map((p, i) => (
              <button
                key={i}
                onClick={() => handleSend(null, p)}
                className="text-xs bg-slate-850 hover:bg-indigo-950/60 hover:text-indigo-300 px-3 py-1 rounded-xl border border-slate-800 hover:border-indigo-800/50 transition font-medium text-slate-400 whitespace-nowrap"
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-950/20">
          {messages.map(msg => (
            <MessageBubble
              key={msg.id}
              msg={msg}
              showSql={openSqlIds.has(msg.id)}
              onToggleSql={toggleSql}
            />
          ))}

          {localLoading && (
            <div className="flex gap-3 max-w-lg">
              <div className="w-8 h-8 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center flex-shrink-0 text-indigo-400">
                <Bot size={16} />
              </div>
              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex items-center gap-3 text-sm text-slate-400">
                <Loader2 size={16} className="animate-spin text-indigo-500" />
                <span>Translating intent, querying Firestore adapter…</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Listening bar */}
        {isListening && (
          <div className="bg-rose-950/30 border-t border-rose-900/40 px-5 py-2 flex items-center justify-between text-xs text-rose-300 font-semibold animate-pulse">
            <div className="flex items-center gap-2">
              <Mic size={14} className="text-rose-500" />
              <span>Listening… speak your question clearly.</span>
            </div>
            <button onClick={() => recognitionRef.current?.stop()} className="text-[10px] underline uppercase font-bold text-rose-400">
              Stop
            </button>
          </div>
        )}

        {/* Input form */}
        <div className="bg-slate-850 p-4 border-t border-slate-800">
          {(activeSession?.context || []).length > 0 && (
            <p className="text-[10px] text-slate-500 mb-2 font-medium">
              💬 Conversation context active — follow-up questions will reference previous results.
            </p>
          )}
          <form onSubmit={handleSend} className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                if (!recognitionRef.current) { alert('Speech recognition not supported. Use Chrome or Edge.'); return; }
                isListening ? recognitionRef.current.stop() : recognitionRef.current.start();
              }}
              className={`p-3 rounded-2xl border transition flex-shrink-0 ${
                isListening
                  ? 'bg-rose-600 border-rose-500 text-white animate-pulse shadow-lg shadow-rose-600/30'
                  : 'bg-slate-800 border-slate-750 text-slate-450 hover:text-slate-200'
              }`}
            >
              {isListening ? <Mic size={17} /> : <MicOff size={17} />}
            </button>

            <input
              type="text"
              value={inputVal}
              onChange={e => setInputVal(e.target.value)}
              disabled={localLoading || externalLoading}
              placeholder="Ask in plain English, or ask a follow-up question…"
              className="flex-1 px-4 py-3 bg-slate-950/60 border border-slate-750 hover:border-slate-700 focus:border-indigo-500 rounded-2xl text-sm text-slate-200 placeholder-slate-550 focus:outline-none transition font-medium"
            />

            <button
              type="submit"
              disabled={!inputVal.trim() || localLoading || externalLoading}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold p-3 rounded-2xl transition shadow-lg shadow-indigo-600/20 disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
            >
              <Send size={17} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
