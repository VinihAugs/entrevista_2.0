import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

interface StepApiKeyProps {
  onContinue: () => void;
}

export const StepApiKey: React.FC<StepApiKeyProps> = ({ onContinue }) => {
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('GEMINI_API_KEY');
      if (saved) setApiKey(saved);
    } catch {}
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = apiKey.trim();
    if (!trimmed) {
      setError('Cole sua GEMINI_API_KEY para continuar.');
      return;
    }

    try {
      window.localStorage.setItem('GEMINI_API_KEY', trimmed);
    } catch {}

    onContinue();
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className="relative bg-slate-900/40 backdrop-blur-xl rounded-[2.5rem] shadow-2xl border border-white/5 overflow-hidden h-full flex flex-col"
    >
      <div className="p-8 md:p-12 flex flex-col flex-1 min-h-0">
        <header className="mb-8">
          <h2 className="text-3xl font-bold text-white mb-2">Chave da API</h2>
          <p className="text-slate-400">
            Cole sua <span className="text-slate-200 font-semibold">GEMINI_API_KEY</span> para usar o entrevistador.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-tighter ml-1">
                GEMINI_API_KEY
              </label>
              <div className="relative">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  placeholder="Cole aqui sua chave"
                  className="w-full p-4 pr-14 bg-slate-900/50 border border-slate-800 rounded-2xl text-slate-200 placeholder:text-slate-600 transition-all hover:bg-slate-800/50 hover:border-slate-700 focus:ring-2 focus:ring-indigo-500/40 outline-none"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey((v) => !v)}
                  aria-label={showApiKey ? 'Ocultar chave' : 'Mostrar chave'}
                  title={showApiKey ? 'Ocultar' : 'Mostrar'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 flex items-center justify-center transition-colors"
                >
                  {showApiKey ? (
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M3 3l18 18M10.58 10.58A2 2 0 0012 14a2 2 0 001.42-.58M9.88 5.09A9.96 9.96 0 0112 5c5.05 0 9.27 3.11 11 7-0.58 1.3-1.41 2.47-2.42 3.42M6.11 6.11C4.5 7.21 3.23 8.96 2 12c1.73 3.89 5.95 7 10 7 1.05 0 2.07-.14 3.05-.4"
                      />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M12 15a3 3 0 100-6 3 3 0 000 6z"
                      />
                    </svg>
                  )}
                </button>
              </div>
              {error && <p className="text-xs text-rose-300 whitespace-pre-wrap">{error}</p>}
              <p className="text-[11px] text-slate-500">
                A chave fica salva apenas no seu navegador (localStorage). Você pode trocar depois quando quiser.
              </p>
              <p className="text-[11px] text-slate-500">
                Não tem uma chave?{' '}
                <a
                  href="https://aistudio.google.com/api-keys"
                  target="_blank"
                  rel="noreferrer"
                  className="text-indigo-300 hover:text-indigo-200 underline underline-offset-2"
                >
                  Crie a sua aqui
                </a>
                .
              </p>
            </div>
          </div>

          <div className="pt-6">
            <button
              type="submit"
              disabled={!apiKey.trim()}
              className="w-full group relative overflow-hidden bg-gradient-to-r from-indigo-600 to-purple-600 p-5 rounded-2xl font-bold text-white shadow-xl shadow-indigo-500/20 transition-all hover:shadow-indigo-500/40 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <span className="relative z-10 flex items-center justify-center gap-2">
                Continuar
                <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </span>
              <div className="absolute inset-0 bg-gradient-to-r from-purple-600 to-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>
          </div>
        </form>
      </div>
    </motion.div>
  );
};


