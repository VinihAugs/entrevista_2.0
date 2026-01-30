
import React, { useCallback, useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { InterviewConfig, ChatMessage } from '../types';
import { startInterviewChat } from '../services/geminiService';
import { Chat, GenerateContentResponse } from '@google/genai';
import { formatModelMessageForDisplay } from '@/utils/chatParsing';

interface ChatInterfaceProps {
  config: InterviewConfig;
  onFinish: (history: ChatMessage[]) => void;
  onBack?: () => void;
}

export const ChatInterface: React.FC<ChatInterfaceProps> = ({ config, onFinish, onBack }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retrySeed, setRetrySeed] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const chatRef = useRef<Chat | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pendingSendRef = useRef<string | null>(null);
  const retryCountRef = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const initGuardRef = useRef<string | null>(null);
  const callTimestampsRef = useRef<number[]>([]);

  const LOCAL_RATE_LIMIT_PER_MINUTE = 18;
  const RATE_WINDOW_MS = 60_000;

  const getLocalRateLimitWaitSeconds = useCallback((): number => {
    const now = Date.now();
    const pruned = callTimestampsRef.current.filter((t) => now - t < RATE_WINDOW_MS);
    callTimestampsRef.current = pruned;
    if (pruned.length < LOCAL_RATE_LIMIT_PER_MINUTE) return 0;
    const oldest = pruned[0];
    const waitMs = RATE_WINDOW_MS - (now - oldest);
    return Math.max(1, Math.ceil(waitMs / 1000));
  }, []);

  const registerApiCall = useCallback(() => {
    const now = Date.now();
    callTimestampsRef.current = [...callTimestampsRef.current, now].filter((t) => now - t < RATE_WINDOW_MS);
  }, []);

  const parseRetryAfterSeconds = useCallback((s: string): number | null => {
    const m = s.match(/retry in\s+([\d.]+)s/i);
    if (!m?.[1]) return null;
    const n = Number(m[1]);
    return Number.isFinite(n) ? Math.max(0, Math.ceil(n)) : null;
  }, []);

  const toErrorMessage = useCallback(
    (e: unknown): string => {
    const raw = e instanceof Error ? e.message : String(e ?? '');

    try {
      const parsed = JSON.parse(raw) as any;
      const msg = parsed?.error?.message;
      if (typeof msg === 'string' && msg.trim()) return msg;
    } catch {}

    const lower = raw.toLowerCase();
    if (lower.includes('api key not valid') || lower.includes('api_key_invalid')) {
      return 'Sua chave do Gemini (GEMINI_API_KEY) é inválida. Volte na tela de configuração e cole uma chave válida.';
    }
    const retryAfter = parseRetryAfterSeconds(raw);
    const isRateLimit =
      lower.includes('rate limit') ||
      lower.includes('too many requests') ||
      lower.includes('resource_exhausted') ||
      Boolean(retryAfter);

    if (isRateLimit) {
      const retryAfter = parseRetryAfterSeconds(raw);
      return [
        'Limite de requisições do Gemini atingido (rate limit).',
        'No free tier isso costuma acontecer ao ultrapassar o limite por minuto (ex.: 20 req/min).',
        retryAfter ? `Sugestão: aguarde ${retryAfter}s e tente novamente.` : null,
        'Dica: se isso acontecer com frequência, use uma chave/projeto com billing habilitado ou reduza a quantidade de tentativas em sequência.',
        'Links úteis:',
        '- ai.google.dev/gemini-api/docs/rate-limits',
      ]
        .filter(Boolean)
        .join('\n');
    }
    if (lower.includes('exceeded your current quota') || lower.includes('quota exceeded')) {
      return [
        'Quota do Gemini excedida para essa chave/projeto.',
        'Verifique no Google AI Studio/Console se seu projeto tem cota ativa e, se necessário, billing habilitado.',
        'Se preferir, troque a chave da API aqui na aplicação.',
        'Link: ai.google.dev/gemini-api/docs/rate-limits',
      ].join('\n');
    }
    if (lower.includes('key') && lower.includes('invalid')) {
      return 'Não consegui autenticar no Gemini. Verifique sua GEMINI_API_KEY e tente novamente.';
    }

    return raw || 'Ocorreu um erro inesperado ao iniciar a entrevista.';
    },
    [parseRetryAfterSeconds]
  );

  const setCooldownFromError = useCallback(
    (raw: string) => {
    const lower = raw.toLowerCase();
    if (!lower.includes('retry in')) return;
    const secs = parseRetryAfterSeconds(raw);
    if (!secs) return;
    // pequeno buffer para evitar bater no limite no exato milissegundo
    setCooldownUntil(Date.now() + secs * 1000 + 250);
    },
    [parseRetryAfterSeconds]
  );

  const isInCooldown = useMemo(
    () => cooldownUntil !== null && nowTick < cooldownUntil,
    [cooldownUntil, nowTick]
  );
  const cooldownSecondsLeft = useMemo(
    () => (cooldownUntil === null ? 0 : Math.max(0, Math.ceil((cooldownUntil - nowTick) / 1000))),
    [cooldownUntil, nowTick]
  );

  useEffect(() => {
    if (cooldownUntil === null) return;

    // tick para re-renderizar o contador e destravar quando passar do tempo
    const interval = window.setInterval(() => setNowTick(Date.now()), 250);

    // garante liberação mesmo se o tab estiver em background (interval pode atrasar)
    const timeoutMs = Math.max(0, cooldownUntil - Date.now());
    const timeout = window.setTimeout(() => {
      setNowTick(Date.now());
      setCooldownUntil((v) => (v !== null && Date.now() >= v ? null : v));
    }, timeoutMs + 50);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [cooldownUntil]);

  const sendPendingIfAny = useCallback(async () => {
    if (!pendingSendRef.current || !chatRef.current) return;
    if (isInCooldown) return;
    if (retryCountRef.current >= 5) return;
    const localWait = getLocalRateLimitWaitSeconds();
    if (localWait > 0) {
      setCooldownUntil(Date.now() + localWait * 1000);
      setError(
        [
          'Limite local de requisições atingido para evitar estourar o rate limit do Gemini.',
          `Aguarde ${localWait}s e tente novamente.`,
        ].join('\n')
      );
      return;
    }

    const msg = pendingSendRef.current;
    pendingSendRef.current = null;
    retryCountRef.current += 1;
    setIsLoading(true);
    setError(null);
    try {
      registerApiCall();
      const response: GenerateContentResponse = await chatRef.current.sendMessage({ message: msg });
      const content = response.text || '';
      setMessages((prev) => [...prev, { role: 'model', content }]);
      retryCountRef.current = 0;
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err ?? '');
      pendingSendRef.current = msg;
      setCooldownFromError(raw);
      setError(toErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [isInCooldown, setCooldownFromError, toErrorMessage]);

  useEffect(() => {
    const initChat = async () => {
      const guardKey = JSON.stringify({ retrySeed, config });
      if (initGuardRef.current === guardKey) return;
      initGuardRef.current = guardKey;

      setIsLoading(true);
      setError(null);
      setCooldownUntil(null);
      pendingSendRef.current = null;
      retryCountRef.current = 0;
      try {
        const localWait = getLocalRateLimitWaitSeconds();
        if (localWait > 0) {
          setCooldownUntil(Date.now() + localWait * 1000);
          setError(
            [
              'Limite local de requisições atingido para evitar estourar o rate limit do Gemini.',
              `Aguarde ${localWait}s e tente novamente.`,
            ].join('\n')
          );
          return;
        }
        const chat = startInterviewChat(config);
        chatRef.current = chat;

        registerApiCall();
        const response: GenerateContentResponse = await chat.sendMessage({ 
          message: `Olá, sou o candidato ${config.userName}. Vamos iniciar a entrevista.` 
        });
        const content = response.text || '';
        setMessages([{ role: 'model', content }]);
      } catch (error) {
        console.error("Failed to start:", error);
        const raw = error instanceof Error ? error.message : String(error ?? '');
        setCooldownFromError(raw);
        setError(toErrorMessage(error));
      } finally {
        setIsLoading(false);
      }
    };
    initChat();
  }, [
    config,
    retrySeed,
    parseRetryAfterSeconds,
    setCooldownFromError,
    toErrorMessage,
    getLocalRateLimitWaitSeconds,
    registerApiCall,
  ]);

  useEffect(() => {
    // Não reenviar automaticamente a última mensagem.
    // Motivo: em caso de rate limit/quota, isso pode gerar chamadas involuntárias e esgotar cota rapidamente.
    // O reenvio deve ser manual via botão "Reenviar última mensagem".
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isInCooldown) return;
    if (!input.trim() || isLoading || !chatRef.current) return;
    const localWait = getLocalRateLimitWaitSeconds();
    if (localWait > 0) {
      setCooldownUntil(Date.now() + localWait * 1000);
      setError(
        [
          'Limite local de requisições atingido para evitar estourar o rate limit do Gemini.',
          `Aguarde ${localWait}s e tente novamente.`,
        ].join('\n')
      );
      return;
    }

    const userMsg = input.trim();
    setInput('');
    const newMessages: ChatMessage[] = [...messages, { role: 'user', content: userMsg }];
    setMessages(newMessages);
    setIsLoading(true);
    setError(null);

    try {
      registerApiCall();
      const response: GenerateContentResponse = await chatRef.current.sendMessage({ message: userMsg });
      const content = response.text || '';
      const finalMessages: ChatMessage[] = [...newMessages, { role: 'model', content }];
      setMessages(finalMessages);

      if (content.includes('ENTREVISTA_CONCLUIDA')) {
        setTimeout(() => onFinish(finalMessages), 2500);
      }
    } catch (error) {
      console.error(error);
      const raw = error instanceof Error ? error.message : String(error ?? '');
      setCooldownFromError(raw);
      setError(toErrorMessage(error));
      pendingSendRef.current = userMsg;
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-slate-900/40 backdrop-blur-xl rounded-[2.5rem] shadow-2xl border border-white/5 flex flex-col h-full min-h-0 overflow-hidden"
    >
      <div className="p-6 border-b border-white/5 bg-slate-900/40 flex justify-between items-center">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-full bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30">
             <span className="text-indigo-400 font-bold">AI</span>
          </div>
          <div>
            <h3 className="font-bold text-white text-sm">{config.jobTitle}</h3>
            <div className="flex items-center gap-2">
               <span className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]"></span>
               <span className="text-[10px] uppercase font-bold text-slate-500 tracking-widest">Live Session</span>
            </div>
          </div>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex-grow min-w-0 overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-6 sm:py-6 space-y-2 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.08),_transparent_55%),radial-gradient(ellipse_at_bottom,_rgba(16,185,129,0.06),_transparent_60%)]"
      >
        {error && (
          <div className="bg-rose-500/10 border border-rose-500/20 text-rose-200 rounded-2xl p-4">
            <p className="text-sm font-semibold">Erro</p>
            <p className="text-sm text-rose-200/90 mt-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{error}</p>
            {isInCooldown && (
              <p className="text-xs text-rose-200/70 mt-2">
                Aguarde <span className="font-semibold">{cooldownSecondsLeft}s</span> e tente novamente.
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setRetrySeed((v) => v + 1)}
                className="px-4 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 text-sm font-semibold text-white"
              >
                Tentar novamente
              </button>
              <button
                type="button"
                onClick={() => {
                  void sendPendingIfAny();
                }}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-white"
              >
                Reenviar última mensagem
              </button>
              <button
                type="button"
                onClick={() => (onBack ? onBack() : window.location.reload())}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-white"
              >
                Trocar chave da API
              </button>
            </div>
            <p className="text-xs text-rose-200/70 mt-2 break-words [overflow-wrap:anywhere]">
              Dica: se `http://localhost:3000` ficar carregando no Windows, teste `http://127.0.0.1:3000`.
            </p>
          </div>
        )}
        <AnimatePresence initial={false}>
          {messages.map((msg, idx) => (
            <motion.div 
              key={idx} 
              initial={{ opacity: 0, x: msg.role === 'user' ? 20 : -20 }}
              animate={{ opacity: 1, x: 0 }}
              className={`flex min-w-0 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[88%] min-w-0 px-4 py-2.5 rounded-2xl shadow-sm ${
                msg.role === 'user' 
                  ? 'bg-emerald-500/90 text-white rounded-tr-md shadow-emerald-500/10' 
                  : 'bg-slate-900/75 text-slate-100 rounded-tl-md border border-white/5'
              }`}>
                <p className="text-sm leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                  {msg.role === 'model'
                    ? formatModelMessageForDisplay(msg.content)
                    : msg.content.trim()}
                </p>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-slate-900/75 px-4 py-2.5 rounded-2xl rounded-tl-md border border-white/5">
              <div className="flex gap-1.5">
                <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce"></div>
                <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:0.4s]"></div>
              </div>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleSend} className="p-4 sm:p-6 bg-slate-900/60 border-t border-white/5 flex gap-3 items-end">
        <textarea
          ref={textareaRef}
          value={input}
          rows={1}
          onChange={(e) => {
            setInput(e.target.value);
            if (error) setError(null);
            const el = e.currentTarget;
            el.style.height = 'auto';
            el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              (e.currentTarget.form as HTMLFormElement | null)?.requestSubmit();
            }
          }}
          placeholder="Digite uma mensagem"
          className="flex-grow min-h-[56px] p-4 bg-slate-950/50 border border-slate-800 rounded-2xl text-slate-200 focus:ring-2 focus:ring-indigo-500/40 outline-none transition-all placeholder:text-slate-600 resize-none max-h-40 leading-5"
          disabled={isLoading || !chatRef.current}
        />
        <button 
          type="submit"
          disabled={isLoading || !input.trim() || !chatRef.current || isInCooldown}
          className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white w-14 h-14 flex items-center justify-center rounded-2xl transition-all shadow-lg shadow-indigo-600/20 active:scale-95 flex-shrink-0"
        >
          <svg className="w-6 h-6 rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </form>
    </motion.div>
  );
};
