import React, { useState, useEffect } from 'react';
import { Settings, Cpu, Volume2, Database, Check, Globe, Play, Sparkles, AlertCircle, CheckCircle2, Loader2, Terminal, Key, ShieldCheck, RefreshCw } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { useI18n } from '../utils/i18n';

export default function SettingsPage() {
  const { lang, changeLanguage, t } = useI18n();
  const [voiceDefault, setVoiceDefault] = useState(false);
  const [maxRows, setMaxRows] = useState(500);
  const [saved, setSaved] = useState(false);

  // API credentials state
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [firebaseJson, setFirebaseJson] = useState("");
  const [apiStatus, setApiStatus] = useState(null);
  const [savingKeys, setSavingKeys] = useState(false);
  const [keysSavedMsg, setKeysSavedMsg] = useState("");

  // AI Testing state
  const [testPrompt, setTestPrompt] = useState("Show top 5 selling products");
  const [testingAi, setTestingAi] = useState(false);
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    fetchApiSettings();
  }, []);

  const fetchApiSettings = async () => {
    const res = await apiRequest("/api/settings/keys");
    if (res.success) {
      setApiStatus(res);
    }
  };

  const handleSaveKeys = async (e) => {
    e.preventDefault();
    setSavingKeys(true);
    setKeysSavedMsg("");
    
    const res = await apiRequest("/api/settings/keys", "POST", {
      gemini_api_key: geminiApiKey,
      firebase_service_account: firebaseJson
    });
    setSavingKeys(false);

    if (res.success) {
      setKeysSavedMsg("API Key and Firebase configuration saved & reloaded!");
      fetchApiSettings();
      setTimeout(() => setKeysSavedMsg(""), 3500);
    } else {
      alert(res.error || "Failed to save API settings.");
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleTestAi = async () => {
    setTestingAi(true);
    setTestResult(null);
    const startTime = performance.now();

    try {
      // Step 1: Health check
      const healthRes = await apiRequest("/api/health");
      
      // Step 2: Query translate test
      const queryRes = await apiRequest("/api/query/translate", "POST", { query: testPrompt });
      const durationMs = Math.round(performance.now() - startTime);

      if (queryRes.success) {
        setTestResult({
          status: 'healthy',
          durationMs,
          service: healthRes.service || "NL2SQL API Agent",
          sql: queryRes.sql,
          explanation: queryRes.explanation,
          recordsReturned: queryRes.data ? queryRes.data.length : 0,
          insightsCount: queryRes.insights ? queryRes.insights.length : 0,
          chartType: queryRes.chartConfig ? queryRes.chartConfig.type : 'none',
          sampleRow: queryRes.data && queryRes.data.length > 0 ? queryRes.data[0] : null
        });
      } else {
        setTestResult({
          status: 'error',
          durationMs,
          error: queryRes.error || "Failed to parse query."
        });
      }
    } catch (err) {
      setTestResult({
        status: 'error',
        durationMs: Math.round(performance.now() - startTime),
        error: err.message || "Connection failed to backend"
      });
    } finally {
      setTestingAi(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <Settings className="text-indigo-400" size={22} />
          <span>{t('settings_title')}</span>
        </h2>
        <p className="text-slate-400 text-xs mt-1">
          {t('settings_desc')}
        </p>
      </div>

      <div className="space-y-6">

        {/* 1. LLM AI & Firebase Firestore Cloud Credentials Panel */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-5">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Cpu size={16} className="text-indigo-400" />
                <span>Live LLM AI & Firebase Cloud Connection</span>
              </h3>
              <p className="text-slate-400 text-xs mt-0.5">
                Connect your Google Gemini API Key and Firebase Firestore database for real-time cloud inference.
              </p>
            </div>
            
            <div className="flex items-center gap-2">
              {apiStatus?.gemini_configured ? (
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/60 border border-emerald-900/40 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <CheckCircle2 size={10} /> Gemini LLM Live
                </span>
              ) : (
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 bg-amber-950/50 border border-amber-900/40 px-2.5 py-0.5 rounded-full">
                  Semantic Engine Active
                </span>
              )}
            </div>
          </div>

          <form onSubmit={handleSaveKeys} className="space-y-4 bg-slate-950/70 p-5 rounded-2xl border border-slate-850">
            {/* Gemini API Key */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Key size={13} className="text-indigo-400" />
                <span>Google Gemini API Key</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={geminiApiKey}
                  onChange={(e) => setGeminiApiKey(e.target.value)}
                  placeholder={apiStatus?.gemini_configured ? `Configured (${apiStatus.gemini_masked_key}) — Enter new key to update` : "Enter your Gemini API Key (e.g. AIzaSy...)"}
                  className="flex-1 bg-slate-900 border border-slate-750 focus:border-indigo-500 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none"
                />
              </div>
              <span className="text-[10px] text-slate-500 block">
                Get a free API key from <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="text-indigo-400 underline">Google AI Studio</a>.
              </span>
            </div>

            {/* Firebase Credentials JSON */}
            <div className="space-y-1.5 pt-2 border-t border-slate-850">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Database size={13} className="text-indigo-400" />
                <span>Firebase Service Account Credentials (JSON)</span>
              </label>
              <textarea
                rows={3}
                value={firebaseJson}
                onChange={(e) => setFirebaseJson(e.target.value)}
                placeholder='Optional: Paste your Firebase service-account.json content here to connect directly to Cloud Firestore'
                className="w-full bg-slate-900 border border-slate-750 focus:border-indigo-500 rounded-xl px-4 py-2 text-xs text-slate-200 font-mono focus:outline-none"
              />
              <div className="flex justify-between items-center text-[10px] text-slate-500 pt-0.5">
                <span>Active Database Source: <strong className="text-slate-300">{apiStatus?.database_source || "Firestore Live Database"}</strong></span>
                <span>Live records: <strong className="text-indigo-300">{apiStatus?.total_products || 0} products</strong>, <strong className="text-indigo-300">{apiStatus?.total_sales || 0} sales</strong></span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-850">
              {keysSavedMsg ? (
                <span className="text-xs text-emerald-400 font-bold flex items-center gap-1">
                  <Check size={14} /> {keysSavedMsg}
                </span>
              ) : (
                <span className="text-[10px] text-slate-500">Keys are encrypted and stored in local environment.</span>
              )}
              <button
                type="submit"
                disabled={savingKeys || (!geminiApiKey && !firebaseJson)}
                className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition shadow-lg shadow-indigo-600/20"
              >
                {savingKeys ? <Loader2 size={13} className="animate-spin" /> : <ShieldCheck size={13} />}
                <span>Save & Reload Credentials</span>
              </button>
            </div>
          </form>
        </div>

        {/* 2. Language & Localization */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Globe size={16} className="text-indigo-400" />
            {t('language_title')}
          </h3>
          <p className="text-slate-400 text-xs">{t('language_desc')}</p>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
            {[
              { code: 'en', label: 'English', flag: '🇺🇸' },
              { code: 'es', label: 'Español', flag: '🇪🇸' },
              { code: 'hi', label: 'हिन्दी', flag: '🇮🇳' },
              { code: 'fr', label: 'Français', flag: '🇫🇷' },
              { code: 'ar', label: 'العربية', flag: '🇸🇦' }
            ].map(l => (
              <button
                key={l.code}
                type="button"
                onClick={() => changeLanguage(l.code)}
                className={`px-3 py-2.5 rounded-2xl border text-xs font-bold transition flex items-center justify-center gap-2 ${
                  lang === l.code
                    ? 'bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-600/30'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <span>{l.flag}</span>
                <span>{l.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 3. AI Connection Diagnostic Test */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles size={16} className="text-indigo-400" />
              {t('ai_test_title')}
            </h3>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/60 border border-emerald-900/40 px-2.5 py-0.5 rounded-full">
              Live Agent Ready
            </span>
          </div>

          <p className="text-slate-400 text-xs">
            {t('ai_test_desc')}
          </p>

          <div className="space-y-3 bg-slate-950/80 p-4 rounded-2xl border border-slate-850">
            <label className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">
              Test Prompt / Natural Query (Any Language: EN, Tamil, Malayalam, Hindi, Tanglish):
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={testPrompt}
                onChange={(e) => setTestPrompt(e.target.value)}
                placeholder="Enter prompt to test AI engine..."
                className="flex-1 bg-slate-900 border border-slate-750 focus:border-indigo-500 rounded-xl px-4 py-2 text-xs text-slate-200 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleTestAi}
                disabled={testingAi || !testPrompt.trim()}
                className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition shadow-lg shadow-indigo-600/20 flex-shrink-0"
              >
                {testingAi ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />}
                <span>{testingAi ? t('testing_ai') : t('test_ai_btn')}</span>
              </button>
            </div>

            {/* Test Results Output */}
            {testResult && (
              <div className="mt-3 pt-3 border-t border-slate-800 space-y-2">
                {testResult.status === 'healthy' ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                        <CheckCircle2 size={14} />
                        {t('ai_status_healthy')}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        Latency: <strong className="text-indigo-400">{testResult.durationMs} ms</strong>
                      </span>
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs space-y-1.5">
                      <div className="flex items-center gap-1.5 text-indigo-300 font-mono text-[11px]">
                        <Terminal size={11} />
                        <span>Generated SQL:</span>
                      </div>
                      <pre className="font-mono text-slate-300 text-[11px] bg-slate-950 p-2 rounded-lg overflow-x-auto whitespace-pre-wrap">
                        {testResult.sql}
                      </pre>
                      <p className="text-slate-400 text-[11px] leading-relaxed">
                        <strong className="text-slate-300">Explanation:</strong> {testResult.explanation}
                      </p>
                      <div className="flex gap-4 text-[10px] text-slate-500 pt-1">
                        <span>Records: <strong className="text-slate-300">{testResult.recordsReturned}</strong></span>
                        <span>Insights: <strong className="text-slate-300">{testResult.insightsCount}</strong></span>
                        <span>Chart: <strong className="text-slate-300 uppercase">{testResult.chartType}</strong></span>
                      </div>
                      {testResult.sampleRow && (
                        <div className="text-[10px] font-mono text-slate-400 bg-slate-950/60 p-2 rounded border border-slate-800 mt-1">
                          Sample Real Data Row: {JSON.stringify(testResult.sampleRow)}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2 bg-rose-950/30 border border-rose-900/40 p-3 rounded-xl text-rose-300 text-xs">
                    <AlertCircle size={15} className="text-rose-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">{t('ai_status_offline')}</p>
                      <p className="text-rose-400/80 text-[11px] mt-0.5">{testResult.error}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 4. General Runtime & Performance Form */}
        <form onSubmit={handleSave} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-6">
          {/* Query Performance Limits */}
          <div className="space-y-3 border-b border-slate-800 pb-5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Database size={16} className="text-indigo-400" />
              Query Performance Limits
            </h3>
            
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Maximum Query Result Rows
              </label>
              <input
                type="number"
                value={maxRows}
                onChange={(e) => setMaxRows(Number(e.target.value))}
                min={10}
                max={5000}
                className="w-full bg-slate-950 border border-slate-750 focus:border-indigo-500 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none"
              />
              <span className="text-[10px] text-slate-500 block">Limits maximum documents returned by queries to preserve browser memory.</span>
            </div>
          </div>

          {/* Voice Assistant Settings */}
          <div className="space-y-3 border-b border-slate-800 pb-5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Volume2 size={16} className="text-indigo-400" />
              Voice Assistant Defaults
            </h3>
            
            <label className="flex items-center gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={voiceDefault}
                onChange={(e) => setVoiceDefault(e.target.checked)}
                className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-xs text-slate-200 font-semibold">
                Enable Text-to-Speech playback by default on query completion
              </span>
            </label>
          </div>

          {/* Save Button */}
          <div className="flex items-center justify-end gap-3 pt-1">
            {saved && (
              <span className="text-xs text-emerald-400 font-bold flex items-center gap-1">
                <Check size={14} /> {t('saved_success')}
              </span>
            )}
            <button
              type="submit"
              className="bg-indigo-650 hover:bg-indigo-500 text-white font-bold px-5 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition shadow-lg shadow-indigo-650/15"
            >
              <Check size={14} />
              <span>{t('save_preferences')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
