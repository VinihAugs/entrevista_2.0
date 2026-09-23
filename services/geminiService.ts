
import { GoogleGenAI, GenerateContentResponse, Type } from "@google/genai";
import { InterviewConfig, ChatMessage, FinalFeedback } from "../types";

const LOCAL_STORAGE_KEY = "GEMINI_API_KEY";
const OPENAI_LOCAL_STORAGE_KEY = "OPENAI_API_KEY";
const PROVIDER_LOCAL_STORAGE_KEY = "AI_PROVIDER";
const OPENAI_MODEL = "gpt-6-astra";
const GEMINI_MODELS = ["gemini-3.6-flash", "gemini-3.5-flash"] as const;

export interface InterviewResponse { text?: string; }
export interface InterviewChat {
  sendMessage: (request: { message: string }) => Promise<InterviewResponse>;
}

const wait = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));
const isTemporaryError = (error: unknown): boolean => {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return ['high demand', 'unavailable', '503', '429', 'rate limit', 'temporarily'].some(term => message.includes(term));
};
const withRetry = async <T>(operation: () => Promise<T>, attempts = 4): Promise<T> => {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try { return await operation(); }
    catch (error) {
      lastError = error;
      if (!isTemporaryError(error) || attempt === attempts - 1) throw error;
      await wait(800 * 2 ** attempt);
    }
  }
  throw lastError;
};

const getProvider = (): 'gemini' | 'openai' =>
  typeof window !== 'undefined' && window.localStorage.getItem(PROVIDER_LOCAL_STORAGE_KEY) === 'openai'
    ? 'openai'
    : 'gemini';

const getGeminiApiKey = (): string => {
  const fromStorage =
    typeof window !== "undefined" ? window.localStorage.getItem(LOCAL_STORAGE_KEY) : null;
  const apiKey = (fromStorage || process.env.API_KEY || process.env.GEMINI_API_KEY) as
    | string
    | undefined;
  if (!apiKey) {
    throw new Error(
      "Chave da API do Gemini não configurada. Volte para a tela de “Chave da API” e cole sua GEMINI_API_KEY (ou crie `.env.local` com GEMINI_API_KEY=...)."
    );
  }
  return apiKey;
};

const getOpenAIApiKey = (): string => {
  const fromStorage = typeof window !== "undefined"
    ? window.localStorage.getItem(OPENAI_LOCAL_STORAGE_KEY)
    : null;
  const apiKey = (fromStorage || process.env.OPENAI_API_KEY) as string | undefined;
  if (!apiKey) throw new Error("OPENAI_API_KEY não configurada. Volte à tela de chave da API.");
  return apiKey;
};

const createSystemInstruction = (config: InterviewConfig): string => `
Você é um entrevistador profissional. Conduza uma entrevista para a vaga de "${config.jobTitle}", nível "${config.level}".
Tipo: ${config.interviewer}. Idioma: ${config.language}. Candidato: ${config.userName}.
Requisitos: ${config.requirements || 'Não informados'}.

REGRAS:
1. Escolha um nome e se apresente no início.
2. Faça uma pergunta por vez e aguarde a resposta.
3. Dê feedback breve antes de cada próxima pergunta.
4. Faça ${config.questionCount} ${config.interviewer === 'Teste' ? 'testes práticos' : 'perguntas'} no total.
5. Testes devem ser claros e totalmente respondíveis pelo chat.
6. ${config.isTestEnabled ? 'Inclua pelo menos um desafio prático.' : 'Não é obrigatório incluir desafio prático.'}
7. Ao terminar, diga exatamente "ENTREVISTA_CONCLUIDA".

Responda sempre no formato:
FEEDBACK: [avaliação ou boas-vindas]
NEXT: [próxima pergunta ou desafio]
`;

const createQuestionsPrompt = (config: InterviewConfig): string => `
Crie exatamente ${config.questionCount} ${config.interviewer === 'Teste' ? 'testes práticos' : 'perguntas de entrevista'} para a vaga "${config.jobTitle}", nível "${config.level}".
Tipo: ${config.interviewer}. Idioma: ${config.language}. Requisitos: ${config.requirements || 'Não informados'}.
${config.isTestEnabled ? 'Inclua pelo menos um desafio prático totalmente respondível pelo chat.' : ''}
Não avalie respostas. Retorne somente JSON válido: {"questions":["pergunta 1","pergunta 2"]}.
`;

const parseQuestions = (text: string, expectedCount: number): string[] => {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const parsed = JSON.parse(cleaned);
  const questions = Array.isArray(parsed?.questions)
    ? parsed.questions.filter((question: unknown): question is string => typeof question === 'string' && question.trim().length > 0)
    : [];
  if (questions.length < expectedCount) throw new Error('A IA não retornou todas as perguntas solicitadas.');
  return questions.slice(0, expectedCount);
};

const createScriptedInterview = (loadQuestions: () => Promise<string[]>): InterviewChat => {
  let questions: string[] | null = null;
  let currentIndex = 0;
  return {
    async sendMessage() {
      if (!questions) {
        questions = await loadQuestions();
        currentIndex = 0;
        return { text: `NEXT: ${questions[0]}` };
      }
      currentIndex += 1;
      return currentIndex < questions.length
        ? { text: `NEXT: ${questions[currentIndex]}` }
        : { text: 'ENTREVISTA_CONCLUIDA' };
    },
  };
};

const extractOpenAIText = (payload: any): string => {
  if (typeof payload?.output_text === 'string') return payload.output_text;
  return (payload?.output || [])
    .flatMap((item: any) => item?.content || [])
    .filter((item: any) => item?.type === 'output_text' && typeof item?.text === 'string')
    .map((item: any) => item.text)
    .join('\n');
};

const requestOpenAIOnce = async (body: Record<string, unknown>): Promise<string> => {
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getOpenAIApiKey()}`,
    },
    body: JSON.stringify({ model: OPENAI_MODEL, ...body }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error?.message || `Erro da OpenAI (${response.status}).`);
  const text = extractOpenAIText(payload);
  if (!text) throw new Error('A OpenAI retornou uma resposta vazia.');
  return text;
};

const requestOpenAI = (body: Record<string, unknown>): Promise<string> =>
  withRetry(() => requestOpenAIOnce(body));

const startOpenAIInterviewChat = (config: InterviewConfig): InterviewChat => {
  return createScriptedInterview(async () => {
    const text = await requestOpenAI({
      instructions: 'Retorne somente JSON válido, sem markdown.',
      input: createQuestionsPrompt(config),
    });
    return parseQuestions(text, config.questionCount);
  });
};

export const startInterviewChat = (config: InterviewConfig): InterviewChat => {
  if (getProvider() === 'openai') return startOpenAIInterviewChat(config);
  const ai = new GoogleGenAI({ apiKey: getGeminiApiKey() });
  
  const systemInstruction = `
    Você é um entrevistador profissional chamado pela IA. 
    Seu papel é conduzir uma entrevista de emprego para a vaga de "${config.jobTitle}" nível "${config.level}".
    Tipo de entrevista: ${config.interviewer}.
    Idioma: ${config.language}.
    Candidato: ${config.userName}.
    Requisitos: ${config.requirements || 'Não informados'}.
    
    REGRAS:
    1. Escolha um nome para você e se apresente no início.
    2. Faça uma pergunta por vez. 
    3. Aguarde a resposta do usuário antes de prosseguir.
    4. Para cada resposta do usuário, forneça um breve feedback/correção ANTES de fazer a próxima pergunta.
    5. No total, você fará ${
      config.interviewer === 'Teste'
        ? `${config.questionCount} ${config.questionCount === 1 ? 'teste prático' : 'testes práticos'}`
        : `${config.questionCount} perguntas`
    }.
    6. Se o modo for "Teste", apresente desafios técnicos/lógicos claros e realistas para resolução.
       - O teste PRECISA ser totalmente respondível via chat, sem depender de rodar código, baixar arquivos, abrir links, IDE, ou recursos externos.
       - Use enunciado objetivo, contexto real da vaga, restrições e critérios de avaliação.
       - Peça a resposta em formato que caiba no chat (ex.: raciocínio passo a passo + pseudocódigo/trecho de código + casos de teste).
       - Inclua exemplos de entrada/saída quando fizer sentido e defina claramente o que é esperado.
       - Corrija como questão: aponte acertos, erros, gaps, e sugira melhoria antes do próximo teste.
    6.1. Se NÃO for modo "Teste" e "Incluir Desafio Prático" estiver habilitado, inclua pelo menos 1 desafio prático como uma das perguntas (mantendo a regra de uma por vez).
    7. Quando terminar todas as perguntas, diga claramente "ENTREVISTA_CONCLUIDA".
    
    FORMATO DA RESPOSTA:
    Sempre responda no formato:
    FEEDBACK: [Sua avaliação da resposta anterior ou boas vindas se for a primeira mensagem]
    NEXT: [Sua próxima pergunta ou desafio]
  `;

  return createScriptedInterview(async () => {
    let lastError: unknown;
    for (const model of GEMINI_MODELS) {
      try {
        const response = await withRetry(() => ai.models.generateContent({
          model,
          contents: createQuestionsPrompt(config),
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                questions: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['questions'],
            },
          },
        }));
        return parseQuestions(response.text || '{}', config.questionCount);
      } catch (error) {
        lastError = error;
        if (!isTemporaryError(error)) throw error;
      }
    }
    throw lastError;
  });
};

export const generateFinalReport = async (history: ChatMessage[], config: InterviewConfig): Promise<FinalFeedback> => {
  if (getProvider() === 'openai') {
    const conversationSummary = history
      .map(m => `${m.role === 'user' ? config.userName : 'Entrevistador'}: ${m.content}`)
      .join('\n');
    const text = await requestOpenAI({
      instructions: 'Responda somente com JSON válido, sem markdown ou texto adicional.',
      input: `Avalie a entrevista abaixo para ${config.userName}, vaga ${config.jobTitle} (${config.level}), modalidade ${config.interviewer}.\n\n${conversationSummary}\n\nRetorne JSON com strengths (string[]), weaknesses (string[]), areasForImprovement (string), summary (string), passProbability (número inteiro de 0 a 100) e questionEvaluations (array com question, answer, correction, guidance e score de 0 a 100 para cada pergunta). A probabilidade é uma estimativa educacional baseada somente nesta simulação, não uma garantia.`,
    });
    const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    return JSON.parse(cleaned) as FinalFeedback;
  }
  const ai = new GoogleGenAI({ apiKey: getGeminiApiKey() });
  
  const conversationSummary = history
    .map(m => `${m.role === 'user' ? config.userName : 'Entrevistador'}: ${m.content}`)
    .join('\n');

  const contents = `
      Com base na seguinte conversa de entrevista, gere um feedback detalhado para o candidato ${config.userName}.
      Vaga: ${config.jobTitle} (${config.level}).
      
      Conversa:
      ${conversationSummary}
      
      Gere um JSON com:
      - strengths: lista de pontos fortes.
      - weaknesses: lista de pontos fracos.
      - areasForImprovement: texto explicando onde melhorar.
      - summary: um resumo geral da performance.
      - passProbability: estimativa inteira de 0 a 100 da probabilidade de aprovação, baseada nesta simulação e adequada à modalidade ${config.interviewer}.
      - questionEvaluations: uma avaliação para cada pergunta com question, answer, correction, guidance e score inteiro de 0 a 100.
      Não trate passProbability como garantia de contratação.
    `;
  const responseConfig = {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
          areasForImprovement: { type: Type.STRING },
          summary: { type: Type.STRING },
          passProbability: { type: Type.INTEGER },
          questionEvaluations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                answer: { type: Type.STRING },
                correction: { type: Type.STRING },
                guidance: { type: Type.STRING },
                score: { type: Type.INTEGER },
              },
              required: ['question', 'answer', 'correction', 'guidance', 'score'],
            },
          },
        },
        required: ["strengths", "weaknesses", "areasForImprovement", "summary", "passProbability", "questionEvaluations"]
      },
    };

  let response: GenerateContentResponse | null = null;
  let lastError: unknown;
  for (const model of GEMINI_MODELS) {
    try {
      response = await withRetry(() => ai.models.generateContent({ model, contents, config: responseConfig }));
      break;
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      if (!isTemporaryError(error)) {
        throw error;
      }
    }
  }

  if (!response) throw lastError;

  return JSON.parse(response.text || '{}') as FinalFeedback;
};
