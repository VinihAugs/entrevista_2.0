
import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  const chatRef = useRef<Chat | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pendingSendRef = useRef<string | null>(null);
  const retryCountRef = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const parseRetryAfterSeconds = (s: string): number | null => {
    const m = s.match(/retry in\s+([\d.]+)s/i);
    if (!m?.[1]) return null;
    const n = Number(m[1]);
    return Number.isFinite(n) ? Math.max(0, Math.ceil(n)) : null;
  };

  const toErrorMessage = (e: unknown): string => {
    const raw = e instanceof Error ? e.message : String(e ?? '');

    // Alguns erros vêm como JSON stringificado no message
    try {
      const parsed = JSON.parse(raw) as any;
      const msg = parsed?.error?.message;
      if (typeof msg === 'string' && msg.trim()) return msg;
    } catch {
      // ignore
    }

    const lower = raw.toLowerCase();
    if (lower.includes('api key not valid') || lower.includes('api_key_invalid')) {
      return 'Sua chave do Gemini (GEMINI_API_KEY) é inválida. Volte na tela de configuração e cole uma chave válida.';
    }
    if (lower.includes('exceeded your current quota') || lower.includes('quota exceeded')) {
      const retryAfter = parseRetryAfterSeconds(raw);
      return [
        'Você atingiu o limite (quota) dessa chave/projeto no Gemini.',
        'Isso acontece quando o projeto está sem cota ativa (ex.: limite 0), sem billing habilitado, ou quando a cota do plano acabou.',
        'Ajuste no Google AI Studio/Console (plano/billing/quotas) ou troque a chave.',
        retryAfter ? `Sugestão: aguarde ${retryAfter}s e tente novamente.` : null,
        'Links úteis:',
        '- ai.google.dev/gemini-api/docs/rate-limits',
        '- ai.dev/rate-limit',
      ]
        .filter(Boolean)
        .join('\n');
    }
    if (lower.includes('key') && lower.includes('invalid')) {
      return 'Não consegui autenticar no Gemini. Verifique sua GEMINI_API_KEY e tente novamente.';
    }

    return raw || 'Ocorreu um erro inesperado ao iniciar a entrevista.';
  };

  const setCooldownFromError = (raw: string) => {
    const lower = raw.toLowerCase();
    if (!lower.includes('retry in')) return;
    const secs = parseRetryAfterSeconds(raw);
    if (!secs) return;
    setCooldownUntil(Date.now() + secs * 1000);
  };

  const isInCooldown = useMemo(() => cooldownUntil !== null && Date.now() < cooldownUntil, [cooldownUntil]);
  const cooldownSecondsLeft = useMemo(
    () => (cooldownUntil === null ? 0 : Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000))),
    [cooldownUntil]
  );

  useEffect(() => {
    if (!isInCooldown) return;
    const t = window.setInterval(() => {
      // força re-render pra atualizar o contador
      setCooldownUntil((v) => (v === null ? null : v));
    }, 250);
    return () => window.clearInterval(t);
  }, [isInCooldown]);

  const sendPendingIfAny = async () => {
    if (!pendingSendRef.current || !chatRef.current) return;
    if (isInCooldown) return;
    if (retryCountRef.current >= 5) return;

    const msg = pendingSendRef.current;
    pendingSendRef.current = null;
    retryCountRef.current += 1;
    setIsLoading(true);
    setError(null);
    try {
      const response: GenerateContentResponse = await chatRef.current.sendMessage({ message: msg });
      const content = response.text || '';
      setMessages((prev) => [...prev, { role: 'model', content }]);
      retryCountRef.current = 0;
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err ?? '');
      // se ainda está em rate limit, reagenda
      pendingSendRef.current = msg;
      setCooldownFromError(raw);
      setError(toErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const initChat = async () => {
      setIsLoading(true);
      setError(null);
      setCooldownUntil(null);
      pendingSendRef.current = null;
      retryCountRef.current = 0;
      try {
        const chat = startInterviewChat(config);
        chatRef.current = chat;
        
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
        // Auto-retry quando o erro pede "retry in Xs"
        if (raw.toLowerCase().includes('retry in')) {
          const secs = parseRetryAfterSeconds(raw) ?? 1;
          window.setTimeout(() => setRetrySeed((v) => v + 1), Math.min(60000, secs * 1000));
        }
      } finally {
        setIsLoading(false);
      }
    };
    initChat();
  }, [config, retrySeed]);

  // Quando o cooldown expira, tenta reenviar a última mensagem que falhou (sem duplicar o "user").
  useEffect(() => {
    if (isInCooldown) return;
    void sendPendingIfAny();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInCooldown]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isInCooldown) return;
    if (!input.trim() || isLoading || !chatRef.current) return;

    const userMsg = input.trim();
    setInput('');
    const newMessages: ChatMessage[] = [...messages, { role: 'user', content: userMsg }];
    setMessages(newMessages);
    setIsLoading(true);
    setError(null);

    try {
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
      // guarda a última mensagem do usuário para reenviar automaticamente quando liberar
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

      <div ref={scrollRef} className="flex-grow overflow-y-auto p-6 space-y-6">
        {error && (
          <div className="bg-rose-500/10 border border-rose-500/20 text-rose-200 rounded-2xl p-4">
            <p className="text-sm font-semibold">Erro</p>
            <p className="text-sm text-rose-200/90 mt-1 whitespace-pre-wrap">{error}</p>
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
                  // se tinha uma mensagem pendente, tentamos reenviar agora (se não estiver em cooldown)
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
            <p className="text-xs text-rose-200/70 mt-2">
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
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[80%] p-5 rounded-3xl ${
                msg.role === 'user' 
                  ? 'bg-indigo-600 text-white rounded-tr-none shadow-xl shadow-indigo-600/10' 
                  : 'bg-slate-800/80 text-slate-200 rounded-tl-none border border-white/5 shadow-lg'
              }`}>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">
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
            <div className="bg-slate-800/80 p-4 rounded-3xl rounded-tl-none border border-white/5">
              <div className="flex gap-1.5">
                <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce"></div>
                <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:0.4s]"></div>
              </div>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleSend} className="p-6 bg-slate-900/60 border-t border-white/5 flex gap-3 items-end">
        <textarea
          ref={textareaRef}
          value={input}
          rows={1}
          onChange={(e) => {
            setInput(e.target.value);
            if (error) setError(null);
            // auto-resize
            const el = e.currentTarget;
            el.style.height = 'auto';
            el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
          }}
          onKeyDown={(e) => {
            // Enter envia, Shift+Enter quebra linha
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              (e.currentTarget.form as HTMLFormElement | null)?.requestSubmit();
            }
          }}
          placeholder="Responda ao entrevistador... (Shift+Enter para quebrar linha)"
          className="flex-grow p-4 bg-slate-950/50 border border-slate-800 rounded-2xl text-slate-200 focus:ring-2 focus:ring-indigo-500/40 outline-none transition-all placeholder:text-slate-600 resize-none max-h-40"
          disabled={isLoading || !chatRef.current}
        />
        <button 
          type="submit"
          disabled={isLoading || !input.trim() || !chatRef.current || isInCooldown}
          className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white w-14 h-14 flex items-center justify-center rounded-2xl transition-all shadow-lg shadow-indigo-600/20 active:scale-95"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </form>
    </motion.div>
  );
};
