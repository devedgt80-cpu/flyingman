export type SubjectId =
  | 'math'
  | 'science'
  | 'arabic'
  | 'english'
  | 'islamic'
  | 'social'
  | 'arts'
  | 'digital'
  | 'lifeSkills'
  | 'pe'
  | 'sports'
  | 'capitals'
  | 'islamQ'
  | 'invent'
  | 'currency'
  | 'awael'
  | 'prophets';

export type TripLength = 'short' | 'medium' | 'long';
export type DigitMode = 'ar' | 'we';

export interface Question {
  id?: string;
  q: string;
  options: string[];
  answer: number; // 0..3
  explanation?: string;
}

export interface SubjectMeta {
  id: SubjectId;
  name: string;
  icon: string;
  category: 'academic' | 'culture';
  color: string;
  badge: string;
  smartDesc: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  email?: string;
  heroSkin: string;
  heroColor: string;
  level: number;
  xp: number;
  bestScore: number;
  totalGames: number;
  totalDistance: number;
  correctAnswers: number;
  wrongAnswers: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface LeaderboardEntry {
  id?: string;
  userId: string;
  displayName: string;
  photoURL?: string;
  heroSkin: string;
  subject: string;
  grade: number;
  score: number;
  distance: number;
  accuracy: number;
  maxStreak: number;
  won: boolean;
  createdAt: string;
}

export interface LessonFile {
  id: string;
  title: string;
  lessonName: string;
  subject: SubjectId;
  grade: number;
  questionsCount: number;
  questions: Question[];
  createdAt: number;
  source: 'ai' | 'smart' | 'paste' | 'file';
}

export interface QuestionPack {
  id?: string;
  title: string;
  description: string;
  subject: SubjectId;
  grade: number;
  lesson?: string;
  questionsCount: number;
  questions: Question[];
  creatorId: string;
  creatorName: string;
  playsCount: number;
  likesCount: number;
  isPublic: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface GameSettings {
  subject: SubjectId;
  grade: number;
  trip: TripLength;
  timeLimit: number; // 0 for untimed, 15, 30
  fiftyCardsCount: number;
  digits: DigitMode;
  lesson: string;
  sourceTab: 'smart' | 'ai' | 'docAi' | 'paste' | 'file' | 'community' | 'lessons';
  customQuestions?: Question[];
  selectedPack?: QuestionPack | null;
  activeLessonFileId?: string;
  theme: 'day' | 'night';
}

export interface PowerUpState {
  shield: number; // remaining seconds
  magnet: number;
  slowmo: number;
  boost: number;
}

export interface FlightEntity {
  id: string;
  type: 'obs' | 'gift' | 'qorb' | 'powerup';
  glyph: string;
  kind?: string;
  x: number;
  y: number;
  size: number;
  vxExtra: number;
  wobAmp: number;
  wobPhase: number;
  baseY: number;
  age: number;
  dead: boolean;
}

export interface GameStats {
  score: number;
  distance: number;
  goal: number;
  energy: number;
  streak: number;
  bestStreak: number;
  correct: number;
  wrong: number;
  giftsCollected: number;
  hitsTaken: number;
  fiftyUsed: number;
  shieldUsed: number;
}
