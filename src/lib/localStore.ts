import { LeaderboardEntry, QuestionPack, UserProfile } from '../types/game';
import { generateQuestionPool } from '../data/questionBanks';

const PROFILE_KEY = 'hero_flight_local_profile_v1';
const LEADERBOARD_KEY = 'hero_flight_local_leaderboard_v1';
const PACKS_KEY = 'hero_flight_local_packs_v1';
const PACKS_SEEDED_KEY = 'hero_flight_local_packs_seeded_v1';
const SESSIONS_KEY = 'hero_flight_local_sessions_v1';

const DEFAULT_PROFILE: UserProfile = {
  uid: 'local_hero',
  displayName: 'البطل الطائر',
  heroSkin: 'classic',
  heroColor: '#3b82f6',
  level: 1,
  xp: 0,
  bestScore: 0,
  totalGames: 0,
  totalDistance: 0,
  correctAnswers: 0,
  wrongAnswers: 0,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export function getLocalUserProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
    }
  } catch (e) {
    console.warn('Error reading local profile:', e);
  }
  const initial = { ...DEFAULT_PROFILE, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(initial));
  } catch (e) {}
  return initial;
}

export function updateLocalUserProfile(data: Partial<UserProfile>): UserProfile {
  const current = getLocalUserProfile();
  const updated: UserProfile = {
    ...current,
    ...data,
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn('Error saving local profile:', e);
  }
  return updated;
}

export function submitLocalLeaderboardScore(entry: Omit<LeaderboardEntry, 'id'>): LeaderboardEntry {
  const list = fetchLocalLeaderboard(undefined, 200);
  const newEntry: LeaderboardEntry = {
    ...entry,
    id: 'score_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    createdAt: entry.createdAt || new Date().toISOString(),
  };

  const updated = [...list, newEntry]
    .sort((a, b) => b.score - a.score || b.distance - a.distance)
    .slice(0, 100);

  try {
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn('Error saving local leaderboard score:', e);
  }
  return newEntry;
}

export function fetchLocalLeaderboard(
  subjectFilter?: string,
  limitCount = 30
): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];
    const list: LeaderboardEntry[] = JSON.parse(raw);
    if (!Array.isArray(list)) return [];

    const filtered =
      subjectFilter && subjectFilter !== 'all'
        ? list.filter((item) => item.subject === subjectFilter)
        : list;

    return filtered
      .sort((a, b) => b.score - a.score || b.distance - a.distance)
      .slice(0, limitCount);
  } catch (e) {
    console.warn('Error reading local leaderboard:', e);
    return [];
  }
}

function ensureStarterPacks(): QuestionPack[] {
  try {
    const raw = localStorage.getItem(PACKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }

    const alreadySeeded = localStorage.getItem(PACKS_SEEDED_KEY);
    if (alreadySeeded) return [];

    const starterPacks: QuestionPack[] = [
      {
        id: 'starter_math_5',
        title: 'حزمة الرياضيات الشاملة - الصف الخامس',
        description: 'مجموعة أسئلة منتقاة في العمليات الحسابية والكسور والهندسة تعمل بدون إنترنت.',
        subject: 'math',
        grade: 5,
        lesson: 'العمليات والكسور',
        questionsCount: 15,
        questions: generateQuestionPool('math', 5, '', 15),
        creatorId: 'local_hero',
        creatorName: 'المكتبة المدمجة',
        playsCount: 0,
        likesCount: 0,
        isPublic: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'starter_science_5',
        title: 'حزمة العلوم والفضاء - الصف الخامس',
        description: 'أسئلة تفاعلية في الكائنات الحية والمجموعة الشمسية والطاقة تعمل بدون إنترنت.',
        subject: 'science',
        grade: 5,
        lesson: 'العلوم والطبيعة',
        questionsCount: 15,
        questions: generateQuestionPool('science', 5, '', 15),
        creatorId: 'local_hero',
        creatorName: 'المكتبة المدمجة',
        playsCount: 0,
        likesCount: 0,
        isPublic: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'starter_arabic_5',
        title: 'حزمة لغتي الجميلة - الصف الخامس',
        description: 'تحديات في القواعد النحوية والإملاء والمفردات تعمل بالكامل بدون اتصال.',
        subject: 'arabic',
        grade: 5,
        lesson: 'القواعد والمفردات',
        questionsCount: 15,
        questions: generateQuestionPool('arabic', 5, '', 15),
        creatorId: 'local_hero',
        creatorName: 'المكتبة المدمجة',
        playsCount: 0,
        likesCount: 0,
        isPublic: true,
        createdAt: new Date().toISOString(),
      },
    ];

    localStorage.setItem(PACKS_KEY, JSON.stringify(starterPacks));
    localStorage.setItem(PACKS_SEEDED_KEY, '1');
    return starterPacks;
  } catch (e) {
    console.warn('Error reading local question packs:', e);
    return [];
  }
}

export function saveLocalQuestionPack(
  pack: Omit<QuestionPack, 'id' | 'createdAt' | 'playsCount' | 'likesCount'>
): QuestionPack {
  const list = ensureStarterPacks();
  const newPack: QuestionPack = {
    ...pack,
    id: 'pack_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    playsCount: 0,
    likesCount: 0,
    createdAt: new Date().toISOString(),
  };

  const updated = [newPack, ...list];
  try {
    localStorage.setItem(PACKS_KEY, JSON.stringify(updated));
    localStorage.setItem(PACKS_SEEDED_KEY, '1');
  } catch (e) {
    console.warn('Error saving local question pack:', e);
  }
  return newPack;
}

export function fetchLocalQuestionPacks(subject?: string): QuestionPack[] {
  const list = ensureStarterPacks();
  if (subject && subject !== 'all') {
    return list.filter((p) => p.subject === subject);
  }
  return list;
}

export function deleteLocalQuestionPack(packId: string): void {
  const list = ensureStarterPacks();
  const updated = list.filter((p) => p.id !== packId);
  try {
    localStorage.setItem(PACKS_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn('Error deleting local question pack:', e);
  }
}

export function logLocalGameSession(session: {
  userId: string;
  subject: string;
  grade: number;
  lesson?: string;
  score: number;
  distance: number;
  maxStreak: number;
  correctCount: number;
  wrongCount: number;
  giftsCount: number;
  hitsCount: number;
  won: boolean;
}): void {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const updated = [
      { ...session, createdAt: new Date().toISOString() },
      ...(Array.isArray(list) ? list : []),
    ].slice(0, 50);
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(updated));
  } catch (e) {}
}
