import { LessonFile, Question, SubjectId } from '../types/game';

const STORAGE_KEY = 'hero_flight_lesson_files_v1';

export function getSavedLessonFiles(): LessonFile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch (e) {
    console.warn('Error reading lesson files:', e);
    return [];
  }
}

export function saveLessonFile(data: {
  title?: string;
  lessonName: string;
  subject: SubjectId;
  grade: number;
  questions: Question[];
  source?: 'ai' | 'smart' | 'paste' | 'file';
}): LessonFile {
  const list = getSavedLessonFiles();

  const title =
    data.title ||
    (data.lessonName
      ? `ملف درس: ${data.lessonName}`
      : `ملف مادة: ${data.subject} - الصف ${data.grade}`);

  const newFile: LessonFile = {
    id: 'lesson_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    title,
    lessonName: data.lessonName || 'عام',
    subject: data.subject,
    grade: data.grade,
    questionsCount: data.questions.length,
    questions: data.questions,
    createdAt: Date.now(),
    source: data.source || 'ai',
  };

  // Prepend to list
  const updated = [newFile, ...list.filter((f) => f.title !== newFile.title)];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn('Error saving lesson file:', e);
  }

  return newFile;
}

export function deleteLessonFile(id: string): void {
  const list = getSavedLessonFiles();
  const updated = list.filter((f) => f.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {}
}

export function getLessonFileById(id: string): LessonFile | null {
  const list = getSavedLessonFiles();
  return list.find((f) => f.id === id) || null;
}

export function updateLessonFileQuestions(id: string, questions: Question[]): LessonFile | null {
  const list = getSavedLessonFiles();
  const fileIdx = list.findIndex((f) => f.id === id);
  if (fileIdx === -1) return null;

  list[fileIdx] = {
    ...list[fileIdx],
    questions,
    questionsCount: questions.length,
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (e) {
    console.warn('Error updating lesson file:', e);
  }
  return list[fileIdx];
}

