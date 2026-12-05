import { Question, SubjectId } from '../types/game';
import { generateQuestionPool, SUBJECT_METAS } from '../data/questionBanks';
import { extractQuestionsFromTextLocally } from './textExtractor';

export interface GenerateAiQuestionsParams {
  subject: SubjectId;
  subjectName?: string;
  grade: number;
  lesson?: string;
  count?: number;
  rawText?: string;
}

export interface GenerateAiQuestionsResult {
  success: boolean;
  questions: Question[];
  source: string;
  error?: string;
}

export async function generateQuestionsWithGemini(
  params: GenerateAiQuestionsParams
): Promise<GenerateAiQuestionsResult> {
  const { subject, grade, lesson = '', count = 10, rawText } = params;
  const subjectName = params.subjectName || SUBJECT_METAS[subject]?.name || subject;

  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (isOnline) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);
      const response = await fetch('/api/gemini/generate-questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subject,
          subjectName,
          grade,
          lesson,
          count,
          rawText,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        if (data.success && Array.isArray(data.questions) && data.questions.length > 0) {
          return {
            success: true,
            questions: data.questions,
            source: 'Google Gemini AI',
          };
        }
      }
    } catch (error: any) {
      console.warn('Gemini API call skipped/failed, falling back to smart local text engine:', error);
    }
  }

  // If rawText was provided, extract questions directly and strictly from that text!
  if (rawText && rawText.trim().length > 0) {
    const textQuestions = extractQuestionsFromTextLocally(rawText, count);
    if (textQuestions.length > 0) {
      return {
        success: true,
        questions: textQuestions,
        source: 'محرك استنتاج النصوص الذكي (100% من النص)',
      };
    }
  }

  // Smart fallback for general curriculum topics without text
  const fallbackQuestions = generateQuestionPool(subject, grade, lesson, count);

  return {
    success: true,
    questions: fallbackQuestions,
    source: 'مولد الأسئلة الذكي المدمج (منهاج)',
  };
}
