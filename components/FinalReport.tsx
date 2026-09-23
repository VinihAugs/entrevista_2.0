
import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ChatMessage, FinalFeedback, InterviewConfig } from '../types';
import { buildTranscript } from '@/utils/chatParsing';

interface FinalReportProps {
  report: FinalFeedback | null;
  isLoading: boolean;
  error?: string | null;
  history: ChatMessage[];
  config: InterviewConfig | null;
  onRestart: () => void;
}

export const FinalReport: React.FC<FinalReportProps> = ({ report, isLoading, error, onRestart, history, config }) => {
  const [isDownloading, setIsDownloading] = useState(false);
  const transcript = useMemo(() => buildTranscript(history), [history]);

  const handleDownloadPdf = async () => {
    if (!report) return;
    setIsDownloading(true);
    try {
      const [{ jsPDF }] = await Promise.all([import('jspdf')]);

      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 14;

      const loadImageDataUrl = async (path: string): Promise<string | null> => {
        try {
          const res = await fetch(path);
          const blob = await res.blob();
          return await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
          });
        } catch {
          return null;
        }
      };

      const logo = await loadImageDataUrl('/interview.png');

      const addPageHeader = (title: string) => {
        doc.setFillColor(12, 18, 32);
        doc.rect(0, 0, pageWidth, 28, 'F');

        if (logo) {
          doc.addImage(logo, 'PNG', margin, 7, 14, 14);
        }
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.text('Interview Pro IA', margin + (logo ? 18 : 0), 15);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(180, 190, 205);
        doc.text(title, margin + (logo ? 18 : 0), 22);
      };

      const ensureSpace = (y: number, needed: number) => {
        if (y + needed <= pageHeight - margin) return y;
        doc.addPage();
        addPageHeader('Relatório em PDF');
        return 34;
      };

      addPageHeader('Relatório em PDF');
      let y = 36;

      doc.setTextColor(35, 45, 60);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('Resumo da Entrevista', margin, y);
      y += 7;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(60, 70, 85);
      const metaLines = [
        `Candidato: ${config?.userName || '-'}`,
        `Vaga: ${config?.jobTitle || '-'} (${String(config?.level || '-')})`,
        `Tipo: ${String(config?.interviewer || '-')}`,
        `Idioma: ${config?.language || '-'}`,
        `Probabilidade estimada de aprovação: ${Math.round(report.passProbability)}%`,
      ];
      for (const line of metaLines) {
        y = ensureSpace(y, 6);
        doc.text(line, margin, y);
        y += 5;
      }

      y += 3;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(35, 45, 60);
      y = ensureSpace(y, 10);
      doc.text('Perguntas, Respostas e Correções', margin, y);
      y += 7;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(30, 35, 45);

      const writeBlock = (label: string, text: string) => {
        const labelColor = [90, 105, 130] as const;
        const bodyColor = [30, 35, 45] as const;
        y = ensureSpace(y, 8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...labelColor);
        doc.text(label, margin, y);
        y += 5;
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...bodyColor);
        const wrapped = doc.splitTextToSize(text, pageWidth - margin * 2);
        y = ensureSpace(y, wrapped.length * 5 + 2);
        doc.text(wrapped, margin, y);
        y += wrapped.length * 5 + 3;
      };

      transcript.forEach((t, idx) => {
        const evaluation = report.questionEvaluations?.[idx];
        writeBlock(`Pergunta ${idx + 1}`, t.question);
        if (t.answer) writeBlock('Resposta', t.answer);
        if (evaluation?.correction) writeBlock('Correção / Feedback', evaluation.correction);
        if (evaluation?.guidance) writeBlock('Como melhorar', evaluation.guidance);
        if (typeof evaluation?.score === 'number') writeBlock('Nota da resposta', `${evaluation.score}/100`);
        y += 2;
      });

      y = ensureSpace(y, 12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(35, 45, 60);
      doc.text('Feedback Final', margin, y);
      y += 7;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(30, 35, 45);

      writeBlock('Resumo Executivo', report.summary);
      if (report.strengths?.length) writeBlock('Pontos Fortes', report.strengths.map((s) => `• ${s}`).join('\n'));
      if (report.weaknesses?.length) writeBlock('Pontos a Melhorar', report.weaknesses.map((w) => `• ${w}`).join('\n'));
      writeBlock('Recomendações', report.areasForImprovement);

      const pageCount = doc.getNumberOfPages();
      for (let p = 1; p <= pageCount; p++) {
        doc.setPage(p);
        doc.setFontSize(9);
        doc.setTextColor(140, 150, 165);
        doc.text(`Página ${p} de ${pageCount}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
      }

      const safeName = (config?.userName || 'candidato').replace(/[^\w\-]+/g, '_');
      doc.save(`InterviewProIA_${safeName}.pdf`);
    } finally {
      setIsDownloading(false);
    }
  };
  if (isLoading) {
    return (
      <div className="bg-slate-900/40 backdrop-blur-xl rounded-[2.5rem] p-16 flex flex-col items-center justify-center text-center space-y-8 border border-white/5">
        <div className="relative">
          <div className="w-24 h-24 border-[6px] border-slate-800 border-t-indigo-500 rounded-full animate-spin"></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-4 h-4 bg-indigo-500 rounded-full animate-pulse shadow-[0_0_15px_rgba(99,102,241,0.8)]"></div>
          </div>
        </div>
        <div>
          <h2 className="text-3xl font-bold text-white mb-3">Gerando Insights</h2>
          <p className="text-slate-500 max-w-sm">Nossa IA está processando sua performance para criar um roadmap de evolução.</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-slate-900/40 backdrop-blur-xl rounded-[2.5rem] p-12 border border-white/5 shadow-2xl">
        <div className="p-6 bg-rose-500/10 border border-rose-500/20 rounded-3xl">
          <h2 className="text-2xl font-black text-white">Não deu pra gerar o relatório</h2>
          <p className="text-sm text-rose-200/90 mt-3 whitespace-pre-wrap">{error}</p>
        </div>
        <div className="mt-8">
          <button
            onClick={onRestart}
            className="bg-white/5 hover:bg-white/10 text-white px-8 py-4 rounded-2xl font-bold border border-white/10 transition-all"
          >
            Voltar e tentar de novo
          </button>
        </div>
      </div>
    );
  }

  if (!report) return null;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6 h-full min-h-0 overflow-y-auto pr-1"
    >
      <div className="bg-slate-900/40 backdrop-blur-xl rounded-[2.5rem] p-8 md:p-12 border border-white/5 shadow-2xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div>
            <h2 className="text-4xl font-black text-white mb-2">Relatório Final</h2>
            <div className="flex items-center gap-2">
               <span className="px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-full text-[10px] font-bold uppercase tracking-widest">Análise Completa</span>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={handleDownloadPdf}
              disabled={!report || isDownloading}
              className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white px-8 py-4 rounded-2xl font-bold border border-indigo-500/30 transition-all flex items-center gap-2"
            >
              {isDownloading ? 'Gerando PDF...' : 'Baixar PDF'}
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v12m0 0l4-4m-4 4l-4-4M5 21h14" />
              </svg>
            </button>
            <button 
              onClick={onRestart}
              className="bg-white/5 hover:bg-white/10 text-white px-8 py-4 rounded-2xl font-bold border border-white/10 transition-all flex items-center gap-2 group"
            >
              Nova Simulação
              <svg className="w-5 h-5 group-hover:rotate-180 transition-transform duration-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
          </div>
        </div>

        <div className="space-y-12">
          <section className="p-8 bg-emerald-500/5 rounded-3xl border border-emerald-500/20">
            <h3 className="text-emerald-400 font-black text-xs uppercase tracking-widest mb-3">
              Probabilidade estimada de aprovação
            </h3>
            <div className="text-5xl font-black text-white">{Math.round(report.passProbability)}%</div>
            <p className="text-xs text-slate-500 mt-3">Estimativa educacional baseada nesta simulação; não é garantia de contratação.</p>
          </section>

          <section className="p-8 bg-indigo-500/5 rounded-3xl border border-indigo-500/10">
            <h3 className="text-indigo-400 font-black text-xs uppercase tracking-widest mb-4 flex items-center gap-2">
               <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
               Resumo Executivo
            </h3>
            <p className="text-slate-300 text-lg leading-relaxed italic font-medium">"{report.summary}"</p>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="p-8 bg-slate-900/80 rounded-3xl border border-white/5">
              <h3 className="text-green-400 font-black text-xs uppercase tracking-widest mb-6 flex items-center gap-2">
                 <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                 Pontos Fortes
              </h3>
              <ul className="space-y-4">
                {report.strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-4 text-slate-300">
                    <span className="mt-1 flex-shrink-0 w-5 h-5 flex items-center justify-center rounded-full bg-green-500/20 text-green-500">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"/></svg>
                    </span>
                    <span className="text-sm font-medium">{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-8 bg-slate-900/80 rounded-3xl border border-white/5">
              <h3 className="text-amber-400 font-black text-xs uppercase tracking-widest mb-6 flex items-center gap-2">
                 <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                 Pontos a Melhorar
              </h3>
              <ul className="space-y-4">
                {report.weaknesses.map((w, i) => (
                  <li key={i} className="flex items-start gap-4 text-slate-300">
                    <span className="mt-1 flex-shrink-0 w-5 h-5 flex items-center justify-center rounded-full bg-amber-500/20 text-amber-500">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path d="M10 18a8 8 0 100-16 8 8 0 000 16zM9 9V5a1 1 0 112 0v4h1a1 1 0 110 2H9a1 1 0 01-1-1z"/></svg>
                    </span>
                    <span className="text-sm font-medium">{w}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <section className="space-y-4">
            <h3 className="text-indigo-400 font-black text-xs uppercase tracking-widest">Avaliação por questão</h3>
            {report.questionEvaluations?.map((evaluation, index) => (
              <article key={index} className="p-6 bg-slate-900/80 rounded-3xl border border-white/5 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <h4 className="text-white font-bold">{index + 1}. {evaluation.question}</h4>
                  <span className="shrink-0 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-300 text-xs font-bold">{evaluation.score}/100</span>
                </div>
                <p className="text-sm text-slate-400"><span className="font-bold text-slate-300">Sua resposta:</span> {evaluation.answer}</p>
                <p className="text-sm text-slate-300"><span className="font-bold text-amber-300">Correção:</span> {evaluation.correction}</p>
                <p className="text-sm text-slate-300"><span className="font-bold text-emerald-300">Como melhorar:</span> {evaluation.guidance}</p>
              </article>
            ))}
          </section>

          <section className="p-10 bg-gradient-to-br from-slate-900 to-slate-950 rounded-[2.5rem] border border-white/5 shadow-inner">
            <h3 className="text-indigo-400 font-black text-xs uppercase tracking-widest mb-6 flex items-center gap-2">
               Recomendações
            </h3>
            <p className="text-slate-400 leading-relaxed text-sm">
              {report.areasForImprovement}
            </p>
          </section>
        </div>
      </div>
    </motion.div>
  );
};
