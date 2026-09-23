
export enum InterviewerType {
  HR = 'RH',
  TECHNICAL = 'Tecnico',
  TEST = 'Teste'
}

export enum JobLevel {
  JUNIOR = 'Junior',
  PLENO = 'Pleno',
  SENIOR = 'Senior',
  ENGINEER = 'Engenheiro',
  CAPTAIN = 'Capitao',
  OTHER = 'Outro'
}

export interface InterviewConfig {
  interviewer: InterviewerType;
  jobTitle: string;
  level: JobLevel | string;
  requirements: string;
  userName: string;
  language: string;
  questionCount: 1 | 2 | 5 | 10;
  isTestEnabled: boolean;
}

export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
  feedback?: string;
}

export interface FinalFeedback {
  strengths: string[];
  weaknesses: string[];
  areasForImprovement: string;
  summary: string;
  passProbability: number;
  questionEvaluations: QuestionEvaluation[];
}

export interface QuestionEvaluation {
  question: string;
  answer: string;
  correction: string;
  guidance: string;
  score: number;
}

export type AIProvider = 'gemini' | 'openai';
