import { ChatMessage } from "../types";

export function stripInterviewMarkers(raw: string): string {
  return (raw || "").replaceAll("ENTREVISTA_CONCLUIDA", "").trim();
}

export function extractFeedbackNext(raw: string): { feedback: string; next: string } {
  const text = stripInterviewMarkers(raw);

  const feedbackIndex = text.toUpperCase().indexOf("FEEDBACK:");
  const nextIndex = text.toUpperCase().indexOf("NEXT:");

  // Se não seguir o formato, devolve tudo como "next" (para não perder texto)
  if (feedbackIndex === -1 && nextIndex === -1) {
    return { feedback: "", next: text.trim() };
  }

  // Só NEXT
  if (nextIndex !== -1 && feedbackIndex === -1) {
    return { feedback: "", next: text.slice(nextIndex + "NEXT:".length).trim() };
  }

  // Só FEEDBACK
  if (feedbackIndex !== -1 && nextIndex === -1) {
    return { feedback: text.slice(feedbackIndex + "FEEDBACK:".length).trim(), next: "" };
  }

  // FEEDBACK + NEXT (ordem esperada)
  const feedback = text.slice(feedbackIndex + "FEEDBACK:".length, nextIndex).trim();
  const next = text.slice(nextIndex + "NEXT:".length).trim();
  return { feedback, next };
}

export function formatModelMessageForDisplay(raw: string): string {
  const { feedback, next } = extractFeedbackNext(raw);

  const parts = [feedback, next].filter(Boolean);
  // Junta sem rótulos "FEEDBACK/NEXT" como pedido
  return parts.join("\n\n").trim();
}

export type TranscriptItem = {
  question: string;
  answer?: string;
  correction?: string;
};

export function buildTranscript(history: ChatMessage[]): TranscriptItem[] {
  const items: TranscriptItem[] = [];
  let awaitingAnswerIndex: number | null = null;

  for (const m of history) {
    if (m.role === "model") {
      const { feedback, next } = extractFeedbackNext(m.content);

      // feedback geralmente corrige a última resposta do usuário
      if (feedback) {
        for (let i = items.length - 1; i >= 0; i--) {
          if (items[i].answer && !items[i].correction) {
            items[i].correction = feedback;
            break;
          }
        }
      }

      if (next) {
        items.push({ question: next });
        awaitingAnswerIndex = items.length - 1;
      }
    } else {
      // user
      if (awaitingAnswerIndex !== null) {
        const cur = items[awaitingAnswerIndex];
        if (!cur.answer) cur.answer = m.content;
        else cur.answer = `${cur.answer}\n${m.content}`;
      }
    }
  }

  return items
    .map((it) => ({
      question: it.question.trim(),
      answer: it.answer?.trim(),
      correction: it.correction?.trim(),
    }))
    .filter((it) => it.question.length > 0);
}


