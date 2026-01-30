
import { GoogleGenAI, Chat, GenerateContentResponse, Type } from "@google/genai";
import { InterviewConfig, ChatMessage, FinalFeedback } from "../types";

const LOCAL_STORAGE_KEY = "GEMINI_API_KEY";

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

export const startInterviewChat = (config: InterviewConfig): Chat => {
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

  return ai.chats.create({
    model: 'gemini-2.5-flash',
    config: {
      systemInstruction,
      temperature: 0.7,
    },
  });
};

export const generateFinalReport = async (history: ChatMessage[], config: InterviewConfig): Promise<FinalFeedback> => {
  const ai = new GoogleGenAI({ apiKey: getGeminiApiKey() });
  
  const conversationSummary = history
    .map(m => `${m.role === 'user' ? config.userName : 'Entrevistador'}: ${m.content}`)
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: `
      Com base na seguinte conversa de entrevista, gere um feedback detalhado para o candidato ${config.userName}.
      Vaga: ${config.jobTitle} (${config.level}).
      
      Conversa:
      ${conversationSummary}
      
      Gere um JSON com:
      - strengths: lista de pontos fortes.
      - weaknesses: lista de pontos fracos.
      - areasForImprovement: texto explicando onde melhorar.
      - summary: um resumo geral da performance.
    `,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
          areasForImprovement: { type: Type.STRING },
          summary: { type: Type.STRING },
        },
        required: ["strengths", "weaknesses", "areasForImprovement", "summary"]
      }
    }
  });

  return JSON.parse(response.text || '{}') as FinalFeedback;
};
