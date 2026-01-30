
import React from 'react';

export const Layout: React.FC<{ children: React.ReactNode; hideFooter?: boolean }> = ({ children, hideFooter }) => {
  return (
    <div className="h-[100svh] bg-slate-950 selection:bg-indigo-500/30 flex flex-col items-center px-4 py-4 md:px-8 md:py-6 relative overflow-hidden">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 blur-[120px] rounded-full"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-600/10 blur-[120px] rounded-full"></div>

      <header className="w-full max-w-4xl flex items-center justify-between mb-6 relative z-10">
        <div className="flex items-center gap-3">
          <img
            src="/gemini.png"
            alt="Gemini"
            className="h-12 w-12 object-contain"
          />
          <div>
            <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
              Interview <span className="text-indigo-400">Pro</span> IA
            </h1>
            <p className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold">Next Gen Recruitment</p>
          </div>
        </div>
      </header>
      
      <main className="w-full max-w-4xl flex-1 min-h-0 relative z-10 overflow-hidden">
        {children}
      </main>
      
      {!hideFooter && (
        <footer className="mt-6 text-slate-600 text-xs tracking-wide relative z-10 flex items-center gap-2">
          <span className="w-1 h-1 rounded-full bg-indigo-500"></span>
          Projeto desenvolvido por Vinicius Augusto para auxilio e treinamento de entrevista de emprego.
          <span className="w-1 h-1 rounded-full bg-indigo-500"></span>
        </footer>
      )}
    </div>
  );
};
