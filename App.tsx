
import React, { useState } from 'react';
import { Layout } from './components/Layout';
import { StepApiKey } from './components/StepApiKey';
import { StepConfig } from './components/StepConfig';
import { ChatInterface } from './components/ChatInterface';
import { FinalReport } from './components/FinalReport';
import { InterviewConfig, ChatMessage, FinalFeedback } from './types';
import { generateFinalReport } from './services/geminiService';

type AppStep = 'apiKey' | 'config' | 'chat' | 'report';

const App: React.FC = () => {
  const [step, setStep] = useState<AppStep>('apiKey');
  const [config, setConfig] = useState<InterviewConfig | null>(null);
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [report, setReport] = useState<FinalFeedback | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const handleApiKeyContinue = () => {
    setStep('config');
  };

  const handleStartInterview = (newConfig: InterviewConfig) => {
    setConfig(newConfig);
    setReportError(null);
    setStep('chat');
  };

  const handleFinishInterview = async (finalHistory: ChatMessage[]) => {
    setHistory(finalHistory);
    setIsGeneratingReport(true);
    setReportError(null);
    setStep('report');
    
    try {
      if (config) {
        const finalReport = await generateFinalReport(finalHistory, config);
        setReport(finalReport);
      }
    } catch (error) {
      console.error("Error generating report:", error);
      setReport(null);
      setReportError(error instanceof Error ? error.message : "Falha ao gerar o relatório final.");
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleRestart = () => {
    setStep('config');
    setConfig(null);
    setHistory([]);
    setReport(null);
    setReportError(null);
  };

  return (
    <Layout hideFooter={step === 'chat'}>
      {step === 'apiKey' && (
        <StepApiKey onContinue={handleApiKeyContinue} />
      )}

      {step === 'config' && (
        <StepConfig onStart={handleStartInterview} />
      )}
      
      {step === 'chat' && config && (
        <ChatInterface
          config={config}
          onFinish={handleFinishInterview}
          onBack={() => setStep('apiKey')}
        />
      )}
      
      {step === 'report' && (
        <FinalReport 
          report={report} 
          isLoading={isGeneratingReport} 
          error={reportError}
          history={history}
          config={config}
          onRestart={handleRestart}
        />
      )}
    </Layout>
  );
};

export default App;
