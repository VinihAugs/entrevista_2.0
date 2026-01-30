
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { InterviewConfig, InterviewerType, JobLevel } from '../types';

interface StepConfigProps {
  onStart: (config: InterviewConfig) => void;
}

const GlassSelect: React.FC<{
  label: string,
  options: { label: string, value: string }[],
  value: string,
  onChange: (val: any) => void,
  disabled?: boolean
}> = ({ label, options, value, onChange, disabled }) => {
  const [isOpen, setIsOpen] = useState(false);
  const selectedOption = options.find(opt => opt.value === value);

  return (
    <div className="relative space-y-2">
      <label className="block text-xs font-bold text-slate-500 uppercase tracking-tighter ml-1">{label}</label>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between p-4 bg-slate-900/50 border border-slate-800 rounded-2xl text-left transition-all hover:bg-slate-800/50 hover:border-slate-700 focus:ring-2 focus:ring-indigo-500/40 focus:outline-none ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <span className="text-slate-200">{selectedOption?.label}</span>
        <svg className={`w-5 h-5 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setIsOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute z-30 w-full mt-2 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden backdrop-blur-xl"
            >
              {options.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={`w-full p-4 text-left transition-colors hover:bg-indigo-600/10 ${value === opt.value ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-300'}`}
                >
                  {opt.label}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export const StepConfig: React.FC<StepConfigProps> = ({ onStart }) => {
  const [config, setConfig] = useState<InterviewConfig>({
    interviewer: InterviewerType.HR,
    jobTitle: '',
    level: JobLevel.JUNIOR,
    requirements: '',
    userName: '',
    language: 'Português',
    questionCount: 5,
    isTestEnabled: false,
  });

  const [customLevel, setCustomLevel] = useState('');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const requiredFields = [config.jobTitle, config.userName];
    const filledFields = requiredFields.filter(field => field.length > 0).length;
    setProgress((filledFields / requiredFields.length) * 100);
  }, [config.jobTitle, config.userName]);

  useEffect(() => {
    if (config.interviewer === InterviewerType.TEST) {
      setConfig((prev) => ({ ...prev, isTestEnabled: true, questionCount: 2 }));
      return;
    }
    setConfig((prev) => ({
      ...prev,
      questionCount: prev.questionCount === 1 || prev.questionCount === 2 ? 5 : prev.questionCount,
    }));
  }, [config.interviewer]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const finalConfig = {
      ...config,
      level: config.level === JobLevel.OTHER ? customLevel : config.level
    };
    onStart(finalConfig);
  };

  const interviewerOptions = [
    { label: 'Recursos Humanos (RH)', value: InterviewerType.HR },
    { label: 'Entrevistador Técnico', value: InterviewerType.TECHNICAL },
    { label: 'Simulador de Testes', value: InterviewerType.TEST },
  ];

  const levelOptions = Object.values(JobLevel).map(l => ({ label: l, value: l }));
  const langOptions = [
    { label: 'Português', value: 'Português' },
    { label: 'English', value: 'Inglês' },
    { label: 'Español', value: 'Espanhol' },
  ];

  const isTestMode = config.interviewer === InterviewerType.TEST;
  const quantityOptions = isTestMode
    ? ([1, 2] as const)
    : ([5, 10] as const);

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="relative bg-slate-900/40 backdrop-blur-xl rounded-[2.5rem] shadow-2xl border border-white/5 overflow-hidden h-full flex flex-col"
    >
      <div className="absolute top-0 left-0 w-full h-1.5 bg-slate-800">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500"
        />
      </div>

      <div className="p-6 md:p-10 flex flex-col flex-1 min-h-0">
        <header className="mb-10 text-center md:text-left">
          <h2 className="text-3xl font-bold text-white mb-2">Setup da Simulação</h2>
          <p className="text-slate-400">Configure os parâmetros para uma entrevista ultra-realista.</p>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            
              <GlassSelect 
                label="Especialista"
                options={interviewerOptions}
                value={config.interviewer}
                onChange={(val) => setConfig({...config, interviewer: val as InterviewerType})}
              />

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-tighter ml-1">Cargo Desejado</label>
                <input 
                  required
                  type="text"
                  placeholder="Ex: Lead Software Engineer"
                  className="w-full p-4 bg-slate-900/50 border border-slate-800 rounded-2xl text-slate-200 placeholder:text-slate-600 transition-all hover:bg-slate-800/50 hover:border-slate-700 focus:ring-2 focus:ring-indigo-500/40 focus:shadow-[0_0_20px_rgba(99,102,241,0.15)] outline-none"
                  value={config.jobTitle}
                  onChange={e => setConfig({...config, jobTitle: e.target.value})}
                />
              </div>

              <GlassSelect 
                label="Senioridade"
                options={levelOptions}
                value={config.level}
                onChange={(val) => setConfig({...config, level: val})}
              />

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-tighter ml-1">Seu Nome</label>
                <input 
                  required
                  type="text"
                  placeholder="Como devemos te chamar?"
                  className="w-full p-4 bg-slate-900/50 border border-slate-800 rounded-2xl text-slate-200 placeholder:text-slate-600 transition-all hover:bg-slate-800/50 hover:border-slate-700 focus:ring-2 focus:ring-indigo-500/40 focus:shadow-[0_0_20px_rgba(99,102,241,0.15)] outline-none"
                  value={config.userName}
                  onChange={e => setConfig({...config, userName: e.target.value})}
                />
              </div>

              <GlassSelect 
                label="Idioma"
                options={langOptions}
                value={config.language}
                onChange={(val) => setConfig({...config, language: val})}
              />

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-tighter ml-1">
                  {isTestMode ? 'Quantidade' : 'Volume da Entrevista'}
                </label>
                <div className="flex gap-4">
                  {quantityOptions.map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setConfig({ ...config, questionCount: count })}
                      className={`flex-1 p-4 rounded-2xl border transition-all ${config.questionCount === count ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/20' : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:bg-slate-800/50'}`}
                    >
                      {isTestMode ? `${count} ${count === 1 ? 'Teste' : 'Testes'}` : `${count} Perguntas`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-tighter ml-1">Job Description (Opcional)</label>
              <textarea 
                rows={3}
                placeholder="Cole os requisitos da vaga para uma entrevista mais personalizada..."
                className="w-full p-4 bg-slate-900/50 border border-slate-800 rounded-2xl text-slate-200 placeholder:text-slate-600 transition-all hover:bg-slate-800/50 hover:border-slate-700 focus:ring-2 focus:ring-indigo-500/40 outline-none resize-none"
                value={config.requirements}
                onChange={e => setConfig({...config, requirements: e.target.value})}
              />
            </div>

            <div className="flex items-center justify-between p-6 bg-indigo-500/5 border border-indigo-500/10 rounded-3xl">
              <div className="flex flex-col">
                <span className="text-sm font-bold text-slate-200">Incluir Desafio Prático?</span>
                <span className="text-xs text-slate-500">
                  {isTestMode
                    ? 'Obrigatório no Simulador de Testes (travado).'
                    : 'Adiciona uma etapa técnica de resolução.'}
                </span>
              </div>
              <button
                type="button"
                disabled={isTestMode}
                onClick={() => setConfig({ ...config, isTestEnabled: !config.isTestEnabled })}
                className={`relative w-14 h-8 rounded-full transition-colors ${config.isTestEnabled ? 'bg-indigo-600' : 'bg-slate-700'}`}
              >
                <motion.div 
                  animate={{ x: config.isTestEnabled ? 28 : 4 }}
                  className="absolute top-1 w-6 h-6 bg-white rounded-full shadow-md"
                />
              </button>
            </div>
          </div>

          <div className="pt-6">
            <button 
              type="submit"
              className="w-full group relative overflow-hidden bg-gradient-to-r from-indigo-600 to-purple-600 p-5 rounded-2xl font-bold text-white shadow-xl shadow-indigo-500/20 transition-all hover:shadow-indigo-500/40 active:scale-[0.98]"
            >
              <span className="relative z-10 flex items-center justify-center gap-2">
                Iniciar Protocolo de Entrevista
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
