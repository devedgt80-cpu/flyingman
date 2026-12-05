import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Volume2,
  VolumeX,
  Pause,
  Play,
  Home,
  Star,
  Flame,
  Zap,
  Shield,
  Magnet,
  Sparkles,
  HelpCircle,
  Award,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Sun,
  Moon,
  RefreshCw,
  Heart,
  ShieldAlert
} from 'lucide-react';
import {
  FlightEntity,
  GameSettings,
  GameStats,
  PowerUpState,
  Question,
  UserProfile
} from '../types/game';
import { HeroAvatar } from './HeroAvatar';
import { sound } from '../lib/audio';
import {
  GRADE_NAMES,
  SUBJECT_METAS,
  generateQuestionPool,
  localizeDigits,
  shuffleArray
} from '../data/questionBanks';
import { generateQuestionsWithGemini } from '../lib/gemini';

const PERSEVERANCE_ADVICES = [
  '🌟 «لا تيأس أبداً! العثرة ليست نهاية الرحلة، بل بداية انطلاقة أقوى نحو القمة! أجب عن الأسئلة أو التقط الهدايا لتستعيد طاقتك وتكمل التحليق 🚀»',
  '💪 «تذكر دائماً: السقوط لا يعني الهزيمة، بل التوقف عن المحاولة هو الهزيمة الحقيقية! قاوم وواصل الطيران!»',
  '✨ «لا تفقد الأمل، فكل محاولة هي خطوة تقربك من القمة! أجب عن كرات الأسئلة واملأ طاقتك بالنور!»',
  '🔥 «الأبطال العظماء هم من ينهضون بعد كل تعثر! ثق بقدراتك ولا تستسلم أبداً!»',
  '🏆 «التحليق العالي يحتاج إلى إصرار! خذ نفساً عميقاً، طاقتك قادرة على العودة والنهوض من جديد!»'
];

interface GameScreenProps {
  settings: GameSettings;
  userProfile: UserProfile | null;
  onGameOver: (won: boolean, stats: GameStats) => void;
  onRestartGame?: () => void;
  onExitToSetup: () => void;
}

const TRIPS_GOAL = { short: 500, medium: 900, long: 1400 };

export const GameScreen: React.FC<GameScreenProps> = ({
  settings,
  userProfile,
  onGameOver,
  onRestartGame,
  onExitToSetup,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Game States
  const [isPaused, setIsPaused] = useState(false);
  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState(false);
  const [muted, setMuted] = useState(sound.muted);
  const [currentTheme, setCurrentTheme] = useState<'day' | 'night'>(settings.theme || 'day');
  const [energy, setEnergy] = useState(65);
  const [distance, setDistance] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [giftsCount, setGiftsCount] = useState(0);
  const [hitsCount, setHitsCount] = useState(0);
  const [fiftyCards, setFiftyCards] = useState(settings.fiftyCardsCount || 3);
  const [shieldCount, setShieldCount] = useState(1);

  // Active Power-ups
  const [powerUps, setPowerUps] = useState<PowerUpState>({
    shield: 0,
    magnet: 0,
    slowmo: 0,
    boost: 0,
  });

  // Hero Maneuver States (Centered in viewport by default)
  const [heroPos, setHeroPos] = useState(() => ({
    x: typeof window !== 'undefined' ? Math.max(0, (window.innerWidth - 105) / 2) : 400,
    y: typeof window !== 'undefined' ? Math.max(0, (window.innerHeight - 105) / 2) : 300,
  }));
  const [heroVelocity, setHeroVelocity] = useState({ vx: 0, vy: 0 });
  const [isHeroHit, setIsHeroHit] = useState(false);
  const [isBoosting, setIsBoosting] = useState(false);
  const [isSputtering, setIsSputtering] = useState(false);
  const [isBraking, setIsBraking] = useState(false);

  // Entities & Float texts
  const [entities, setEntities] = useState<FlightEntity[]>([]);
  const [floatTexts, setFloatTexts] = useState<
    { id: string; text: string; x: number; y: number; isNegative?: boolean }[]
  >([]);

  // Question Modal States & Strict Zero-Repetition Tracker
  const [questions, setQuestions] = useState<Question[]>([]);
  const usedQuestionsRef = useRef<Set<string>>(new Set());
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [isQModalOpen, setIsQModalOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [eliminatedOptions, setEliminatedOptions] = useState<number[]>([]);
  const [qTimeLeft, setQTimeLeft] = useState(0);
  const [qFeedback, setQFeedback] = useState<{ isCorrect: boolean; text: string } | null>(null);
  const [questionsAnsweredTotal, setQuestionsAnsweredTotal] = useState(0);

  // Technical Glitch Recovery & Perseverance Advice States
  const [glitchToast, setGlitchToast] = useState('');
  const [activeAdvice, setActiveAdvice] = useState(() => PERSEVERANCE_ADVICES[0]);
  const hasSelectedAdviceRef = useRef(false);

  const goal = TRIPS_GOAL[settings.trip] || 900;
  const progressRatio = Math.min(1, Math.max(0, distance / goal));

  const initCenterX = typeof window !== 'undefined' ? Math.max(0, (window.innerWidth - 105) / 2) : 400;
  const initCenterY = typeof window !== 'undefined' ? Math.max(0, (window.innerHeight - 105) / 2) : 300;

  // Mutable Game Ref for fast 60FPS loop
  const gameRef = useRef({
    energy: 65,
    distance: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    correctCount: 0,
    wrongCount: 0,
    giftsCount: 0,
    hitsCount: 0,
    fiftyCards: settings.fiftyCardsCount || 3,
    invincibleTimer: 1.5,
    hero: { x: initCenterX, y: initCenterY, w: 105, h: 105, vx: 0, vy: 0 },
    keys: { up: false, down: false, left: false, right: false },
    touchTarget: null as { x: number; y: number } | null,
    timers: { obs: 2.2, gift: 6.0, qorb: 5.0 },
    entities: [] as FlightEntity[],
    powerUps: { shield: 0, magnet: 0, slowmo: 0, boost: 0 },
    isGameOver: false,
    inQuestion: false,
  });

  // Center Hero precisely on mount & container measurement
  useEffect(() => {
    const setGeometricCenter = () => {
      const bounds = containerRef.current?.getBoundingClientRect();
      const stageW = bounds?.width || window.innerWidth || 800;
      const stageH = bounds?.height || window.innerHeight || 600;
      const heroW = 105;
      const heroH = 105;
      const centerX = Math.max(0, (stageW - heroW) / 2);
      const centerY = Math.max(0, (stageH - heroH) / 2);

      gameRef.current.hero.x = centerX;
      gameRef.current.hero.y = centerY;
      setHeroPos({ x: centerX, y: centerY });
    };

    setGeometricCenter();
    const timer = setTimeout(setGeometricCenter, 50);
    window.addEventListener('resize', setGeometricCenter);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', setGeometricCenter);
    };
  }, []);

  // Prepare initial questions pool on mount
  useEffect(() => {
    let pool: Question[] = [];
    if (settings.customQuestions && settings.customQuestions.length > 0) {
      pool = shuffleArray([...settings.customQuestions]);
    } else if (settings.selectedPack && settings.selectedPack.questions?.length > 0) {
      pool = shuffleArray([...settings.selectedPack.questions]);
    } else {
      pool = generateQuestionPool(settings.subject, settings.grade, settings.lesson, 30);
    }

    setQuestions(pool);
    usedQuestionsRef.current.clear();
  }, [settings]);

  // Handle float text notification
  const addFloatText = useCallback(
    (text: string, x: number, y: number, isNegative = false) => {
      const id = Math.random().toString(36).substring(2, 9);
      setFloatTexts((prev) => [...prev, { id, text, x, y, isNegative }]);
      setTimeout(() => {
        setFloatTexts((prev) => prev.filter((item) => item.id !== id));
      }, 1200);
    },
    []
  );

  // Trigger Question Orb with Zero Repetition
  const triggerQuestionModal = useCallback(() => {
    const g = gameRef.current;
    if (g.isGameOver || g.inQuestion) return;
    g.inQuestion = true;

    // Filter available questions to find one that was NEVER used in this session
    let available = questions.filter((q) => !usedQuestionsRef.current.has(q.q.trim()));

    let chosenQ: Question;
    if (available.length > 0) {
      chosenQ = available[0];
    } else {
      // If pool is fully exhausted, recycle from custom questions if available, otherwise generate fresh pool
      usedQuestionsRef.current.clear();
      if (settings.customQuestions && settings.customQuestions.length > 0) {
        const recycled = shuffleArray([...settings.customQuestions]);
        chosenQ = recycled[0];
        setQuestions(recycled);
      } else {
        const freshPool = generateQuestionPool(settings.subject, settings.grade, settings.lesson, 20);
        chosenQ = freshPool[0];
        setQuestions(freshPool);
      }
    }

    // Mark as used
    usedQuestionsRef.current.add(chosenQ.q.trim());
    setQuestionsAnsweredTotal((prev) => prev + 1);

    setCurrentQuestion(chosenQ);
    setSelectedOption(null);
    setEliminatedOptions([]);
    setQFeedback(null);
    setIsQModalOpen(true);

    sound.questionOrb();

    if (settings.timeLimit > 0) {
      setQTimeLeft(settings.timeLimit);
    }
  }, [questions, settings]);

  // Recalibrate / Fix Glitch during gameplay
  const handleGlitchFix = () => {
    const bounds = containerRef.current?.getBoundingClientRect();
    const stageW = bounds?.width || (typeof window !== 'undefined' ? window.innerWidth : 800);
    const stageH = bounds?.height || (typeof window !== 'undefined' ? window.innerHeight : 600);
    const heroW = 105;
    const heroH = 105;
    const cx = Math.max(0, (stageW - heroW) / 2);
    const cy = Math.max(0, (stageH - heroH) / 2);

    const g = gameRef.current;
    g.isGameOver = false;
    g.inQuestion = false;
    g.hero.x = cx;
    g.hero.y = cy;
    g.hero.vx = 0;
    g.hero.vy = 0;
    g.keys = { up: false, down: false, left: false, right: false };
    g.touchTarget = null;
    g.invincibleTimer = 4.0; // 4 seconds invincibility

    // Clear any obstacles currently colliding or on screen
    g.entities = g.entities.filter((e) => e.type !== 'obs');

    // Ensure plenty of flight energy
    g.energy = Math.max(g.energy, 65);
    setEnergy(g.energy);
    setIsPaused(false);
    setIsQModalOpen(false);

    setHeroPos({ x: cx, y: cy });
    setHeroVelocity({ vx: 0, vy: 0 });
    setIsHeroHit(false);
    setIsSputtering(false);
    setIsBraking(false);

    sound.boost();
    setGlitchToast('✅ تم إصلاح الخلل الفني وإعادة تموضع البطل وموازنة مسار الطيران بنجاح!');
    setTimeout(() => setGlitchToast(''), 4000);
  };

  // Answer selected question
  const handleAnswerQuestion = (idx: number | null) => {
    if (!currentQuestion || selectedOption !== null) return;
    const g = gameRef.current;
    setSelectedOption(idx);

    const isCorrect = idx === currentQuestion.answer;
    if (isCorrect) {
      const newStreak = g.streak + 1;
      g.streak = newStreak;
      g.bestStreak = Math.max(g.bestStreak, newStreak);
      g.correctCount += 1;

      const energyGain = 15 + (newStreak >= 3 ? 5 : 0);
      const pointsGain = 10 + (newStreak >= 3 ? newStreak * 5 : 0);

      g.energy = Math.min(100, g.energy + energyGain);
      g.score += pointsGain;

      setStreak(newStreak);
      setBestStreak(g.bestStreak);
      setCorrectCount(g.correctCount);
      setEnergy(g.energy);
      setScore(g.score);

      setQFeedback({
        isCorrect: true,
        text: `أحسنت يا بطل! ⚡ +${localizeDigits(energyGain, settings.digits)}٪ طاقة ${
          newStreak >= 3 ? `🔥 (مضاعف التتابع ×${localizeDigits(newStreak, settings.digits)})` : ''
        }`,
      });

      sound.correct();
      if (newStreak >= 3) sound.combo(newStreak);
      setIsBoosting(true);
      setTimeout(() => setIsBoosting(false), 900);
    } else {
      g.streak = 0;
      g.wrongCount += 1;
      const energyLoss = 12;
      g.energy = Math.max(0, g.energy - energyLoss);

      setStreak(0);
      setWrongCount(g.wrongCount);
      setEnergy(g.energy);

      const correctAnsStr = currentQuestion.options[currentQuestion.answer];
      setQFeedback({
        isCorrect: false,
        text: `${idx === null ? 'انتهى الوقت! ⏰ ' : 'إجابة خاطئة 💥 '} — الصحيح: «${correctAnsStr}» (−${localizeDigits(
          energyLoss,
          settings.digits
        )}٪ طاقة)`,
      });

      sound.wrong();
      setIsSputtering(true);
      setTimeout(() => setIsSputtering(false), 1200);
    }

    // Resume flight after brief review
    setTimeout(() => {
      setIsQModalOpen(false);
      g.inQuestion = false;
      g.invincibleTimer = 1.2;
      setIsHeroHit(true);
      setTimeout(() => setIsHeroHit(false), 1200);

      if (g.energy <= 0) {
        handleGameOver(false);
      }
    }, 1600);
  };

  // Question Timer Countdown
  useEffect(() => {
    if (!isQModalOpen || settings.timeLimit <= 0 || selectedOption !== null) return;
    const interval = setInterval(() => {
      setQTimeLeft((prev) => {
        if (prev <= 0.2) {
          clearInterval(interval);
          handleAnswerQuestion(null);
          return 0;
        }
        return prev - 0.1;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [isQModalOpen, selectedOption, settings.timeLimit, currentQuestion]);

  // Use 50% Lifeline
  const handleUseFifty = () => {
    if (!currentQuestion || selectedOption !== null || fiftyCards <= 0) return;
    const wrongIdxs = [0, 1, 2, 3].filter((i) => i !== currentQuestion.answer);
    const toEliminate = shuffleArray(wrongIdxs).slice(0, 2);
    setEliminatedOptions(toEliminate);
    setFiftyCards((prev) => prev - 1);
    gameRef.current.fiftyCards -= 1;
    sound.fifty();
  };

  // Activate Shield Power-up manually
  const handleActivateShield = () => {
    if (shieldCount <= 0 || gameRef.current.powerUps.shield > 0) return;
    setShieldCount((prev) => prev - 1);
    gameRef.current.powerUps.shield = 8.0;
    setPowerUps((prev) => ({ ...prev, shield: 8.0 }));
    sound.shield();
    addFloatText('🛡️ تم تفعيل درع الحماية!', heroPos.x, heroPos.y, false);
  };

  // End Game
  const handleGameOver = (won: boolean) => {
    const g = gameRef.current;
    if (g.isGameOver) return;
    g.isGameOver = true;

    if (won) {
      sound.win();
    } else {
      sound.lose();
    }

    onGameOver(won, {
      score: g.score,
      distance: g.distance,
      goal,
      energy: g.energy,
      streak: g.streak,
      bestStreak: g.bestStreak,
      correct: g.correctCount,
      wrong: g.wrongCount,
      giftsCollected: g.giftsCount,
      hitsTaken: g.hitsCount,
      fiftyUsed: (settings.fiftyCardsCount || 3) - g.fiftyCards,
      shieldUsed: 1 - shieldCount,
    });
  };

  // Keyboard controls listener (Full 4-Way Arrow/WASD Navigation across the full screen)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isQModalOpen) {
        if (['1', '2', '3', '4'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          if (!eliminatedOptions.includes(idx)) {
            handleAnswerQuestion(idx);
          }
        }
        return;
      }

      const k = gameRef.current.keys;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        k.up = true;
      }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        k.down = true;
      }
      // Left is forward rush towards oncoming stream
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        k.left = true;
      }
      // Right is pulling back / airbraking
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        k.right = true;
      }
      if (e.key === ' ' || e.key === 'Shift') {
        e.preventDefault();
        gameRef.current.powerUps.boost = 2.0;
        setIsBoosting(true);
        sound.boost();
      }
      if (e.key === 'p' || e.key === 'P') {
        setIsPaused((prev) => !prev);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const k = gameRef.current.keys;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') k.up = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') k.down = false;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') k.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') k.right = false;
      if (e.key === ' ' || e.key === 'Shift') setIsBoosting(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isQModalOpen, eliminatedOptions, selectedOption]);

  // Main 60 FPS Game Loop with Unrestricted Full-Screen Maneuvering
  useEffect(() => {
    let animationFrameId: number;
    let lastTime = performance.now();

    const loop = (time: number) => {
      const dt = Math.min(0.05, (time - lastTime) / 1000 || 0);
      lastTime = time;

      const g = gameRef.current;

      if (!isPaused && !g.isGameOver && !g.inQuestion && containerRef.current) {
        const bounds = containerRef.current.getBoundingClientRect();
        const stageW = bounds.width || window.innerWidth || 800;
        const stageH = bounds.height || window.innerHeight || 600;

        // 1. Move Hero freely across entire screen (Up, Down, Forward, Back)
        let vx = 0;
        let vy = 0;
        if (g.keys.up) vy -= 1;
        if (g.keys.down) vy += 1;
        if (g.keys.left) vx -= 1; // forward rush
        if (g.keys.right) vx += 1; // airbrake retreat

        if (g.touchTarget) {
          const dx = g.touchTarget.x - g.hero.x;
          const dy = g.touchTarget.y - g.hero.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 2) {
            vx = Math.max(-1, Math.min(1, dx / 35));
            vy = Math.max(-1, Math.min(1, dy / 35));
            const followSpeed = Math.min(1, dt * 24);
            g.hero.x += dx * followSpeed;
            g.hero.y += dy * followSpeed;
          }
        } else if (vx !== 0 || vy !== 0) {
          const mag = Math.hypot(vx, vy);
          const forwardBoost = vx < 0 ? 1.4 : 1.0;
          const baseSpeed = (g.powerUps.boost > 0 ? 680 : 500) * forwardBoost;
          g.hero.x += (vx / mag) * baseSpeed * dt;
          g.hero.y += (vy / mag) * baseSpeed * dt;
        }

        g.hero.vx = vx;
        g.hero.vy = vy;
        setHeroVelocity({ vx, vy });
        setIsBraking(vx > 0.2);

        // Allow Hero to move completely across the full screen area
        g.hero.x = Math.max(0, Math.min(stageW - g.hero.w, g.hero.x));
        g.hero.y = Math.max(0, Math.min(stageH - g.hero.h, g.hero.y));
        setHeroPos({ x: g.hero.x, y: g.hero.y });

        // 2. Power-ups decay
        if (g.powerUps.shield > 0) g.powerUps.shield = Math.max(0, g.powerUps.shield - dt);
        if (g.powerUps.magnet > 0) g.powerUps.magnet = Math.max(0, g.powerUps.magnet - dt);
        if (g.powerUps.boost > 0) g.powerUps.boost = Math.max(0, g.powerUps.boost - dt);
        setPowerUps({ ...g.powerUps });

        // 3. Distance & Energy Burn (Influenced by forward/backward flight)
        const flightModifier = vx < 0 ? 1.4 : vx > 0 ? 0.7 : 1.0;
        const speedMultiplier = (g.powerUps.boost > 0 ? 1.9 : 1.0) * flightModifier;
        const metersPerSec = (9 + (g.distance / goal) * 6) * speedMultiplier;
        g.distance += metersPerSec * dt;
        g.energy -= 1.05 * dt * (1 + (g.distance / goal) * 0.25);

        setDistance(g.distance);
        setEnergy(Math.max(0, g.energy));

        // Trigger or reset perseverance advice when energy drops into danger zone
        if (g.energy <= 22 && !hasSelectedAdviceRef.current) {
          hasSelectedAdviceRef.current = true;
          const randomAdv = PERSEVERANCE_ADVICES[Math.floor(Math.random() * PERSEVERANCE_ADVICES.length)];
          setActiveAdvice(randomAdv);
        } else if (g.energy > 30) {
          hasSelectedAdviceRef.current = false;
        }

        if (g.invincibleTimer > 0) {
          g.invincibleTimer -= dt;
        }

        // 4. Entity Spawners
        g.timers.obs -= dt;
        if (g.timers.obs <= 0) {
          const obsList = [
            { glyph: '⛈️', size: 54 },
            { glyph: '☄️', size: 46 },
            { glyph: '🦅', size: 44 },
            { glyph: '🛸', size: 48 },
          ];
          const chosen = obsList[Math.floor(Math.random() * obsList.length)];
          g.entities.push({
            id: Math.random().toString(36).substring(2, 9),
            type: 'obs',
            glyph: chosen.glyph,
            x: -80,
            y: Math.random() * (stageH - 180) + 70,
            size: chosen.size,
            vxExtra: Math.random() * 40,
            wobAmp: chosen.glyph === '🦅' ? 30 : 0,
            wobPhase: Math.random() * 6.28,
            baseY: Math.random() * (stageH - 180) + 70,
            age: 0,
            dead: false,
          });
          g.timers.obs = Math.max(0.9, 2.4 - (g.distance / goal) * 1.2 + Math.random() * 0.8);
        }

        g.timers.gift -= dt;
        if (g.timers.gift <= 0) {
          const gifts = [
            { glyph: '🎁', kind: 'energy', size: 44 },
            { glyph: '⭐', kind: 'pts30', size: 40 },
            { glyph: '🪙', kind: 'pts15', size: 38 },
            { glyph: '🛡️', kind: 'shield', size: 42 },
          ];
          const chosen = gifts[Math.floor(Math.random() * gifts.length)];
          g.entities.push({
            id: Math.random().toString(36).substring(2, 9),
            type: 'gift',
            glyph: chosen.glyph,
            kind: chosen.kind,
            x: -80,
            y: Math.random() * (stageH - 180) + 70,
            size: chosen.size,
            vxExtra: 0,
            wobAmp: 0,
            wobPhase: 0,
            baseY: 0,
            age: 0,
            dead: false,
          });
          g.timers.gift = Math.random() * 5 + 6;
        }

        g.timers.qorb -= dt;
        if (g.timers.qorb <= 0) {
          const hasExistingOrb = g.entities.some((e) => e.type === 'qorb' && !e.dead);
          if (!hasExistingOrb) {
            g.entities.push({
              id: Math.random().toString(36).substring(2, 9),
              type: 'qorb',
              glyph: '❓',
              x: -80,
              y: Math.random() * (stageH - 190) + 80,
              size: 64,
              vxExtra: -25,
              wobAmp: 16,
              wobPhase: Math.random() * 6.28,
              baseY: Math.random() * (stageH - 190) + 80,
              age: 0,
              dead: false,
            });
            g.timers.qorb = Math.random() * 6 + 10;
          } else {
            g.timers.qorb = 3.0;
          }
        }

        // 5. Move & Collide Entities
        const forwardSpeed = (140 + (g.distance / goal) * 110) * speedMultiplier;
        const heroCenter = { x: g.hero.x + g.hero.w / 2, y: g.hero.y + g.hero.h / 2 };

        for (const ent of g.entities) {
          ent.age += dt;
          ent.x += (forwardSpeed + ent.vxExtra) * dt;
          if (ent.wobAmp > 0) {
            ent.wobPhase += dt * 2.2;
            ent.y = ent.baseY + Math.sin(ent.wobPhase) * ent.wobAmp;
          }

          // Magnet Power-up Attraction
          if (g.powerUps.magnet > 0 && ent.type === 'gift') {
            const dx = heroCenter.x - ent.x;
            const dy = heroCenter.y - ent.y;
            ent.x += dx * dt * 4.5;
            ent.y += dy * dt * 4.5;
          }

          if (ent.x > stageW + 120) {
            ent.dead = true;
          } else if (g.invincibleTimer <= 0 && ent.age > 0.35) {
            // Collision detection
            const rx = g.hero.w * 0.36 + ent.size * 0.4;
            const ry = g.hero.h * 0.32 + ent.size * 0.4;
            if (
              Math.abs(ent.x + ent.size / 2 - heroCenter.x) < rx &&
              Math.abs(ent.y + ent.size / 2 - heroCenter.y) < ry
            ) {
              ent.dead = true;

              // Handle Collision Events
              if (ent.type === 'obs') {
                if (g.powerUps.shield > 0) {
                  g.powerUps.shield = 0;
                  addFloatText('🛡️ الدرع تصدى للصدمة!', ent.x, ent.y, false);
                  sound.shield();
                } else {
                  g.hitsCount += 1;
                  g.energy = Math.max(0, g.energy - 9);
                  g.streak = 0;
                  setStreak(0);
                  setHitsCount(g.hitsCount);
                  setEnergy(g.energy);
                  g.invincibleTimer = 1.4;
                  setIsHeroHit(true);
                  setTimeout(() => setIsHeroHit(false), 1400);
                  sound.hit();
                  addFloatText('−' + localizeDigits(9, settings.digits) + '٪ ⚡', ent.x, ent.y, true);
                }
              } else if (ent.type === 'gift') {
                g.giftsCount += 1;
                setGiftsCount(g.giftsCount);
                if (ent.kind === 'energy') {
                  g.energy = Math.min(100, g.energy + 8);
                  setEnergy(g.energy);
                  addFloatText('+8٪ ⚡', ent.x, ent.y, false);
                } else if (ent.kind === 'pts30') {
                  g.score += 30;
                  setScore(g.score);
                  addFloatText('+30 ⭐', ent.x, ent.y, false);
                } else if (ent.kind === 'shield') {
                  g.powerUps.shield = 6.0;
                  addFloatText('🛡️ درع نشط!', ent.x, ent.y, false);
                  sound.shield();
                } else {
                  g.score += 15;
                  setScore(g.score);
                  addFloatText('+15 🪙', ent.x, ent.y, false);
                }
                sound.gift();
              } else if (ent.type === 'qorb') {
                triggerQuestionModal();
              }
            }
          }
        }

        g.entities = g.entities.filter((e) => !e.dead);
        setEntities([...g.entities]);

        // 6. Check Win/Loss conditions
        if (g.energy <= 0) {
          handleGameOver(false);
        } else if (g.distance >= goal) {
          handleGameOver(true);
        }
      }

      animationFrameId = requestAnimationFrame(loop);
    };

    animationFrameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [isPaused, goal, triggerQuestionModal, settings.digits]);

  // Touch / Mouse screen dragging across the full screen without boundary limits
  const handlePointerDown = (e: React.PointerEvent) => {
    if (isPaused || isQModalOpen || isExitConfirmOpen) return;
    
    // Ignore clicks on buttons, inputs, dialogs or interactive overlays
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, a, input, select, textarea, [data-interactive="true"]')) {
      return;
    }

    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch (err) {}
    const r = containerRef.current?.getBoundingClientRect();
    if (!r) return;
    const x = e.clientX - r.left - gameRef.current.hero.w / 2;
    const y = e.clientY - r.top - gameRef.current.hero.h / 2;
    gameRef.current.touchTarget = { x, y };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (isPaused || isQModalOpen || isExitConfirmOpen || !containerRef.current) return;
    if (gameRef.current.touchTarget || e.buttons > 0) {
      const r = containerRef.current.getBoundingClientRect();
      const x = e.clientX - r.left - gameRef.current.hero.w / 2;
      const y = e.clientY - r.top - gameRef.current.hero.h / 2;
      gameRef.current.touchTarget = { x, y };
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch (err) {}
    gameRef.current.touchTarget = null;
  };

  // Directional Virtual Maneuver Pad Handlers
  const handleDirectionPress = (dir: 'up' | 'down' | 'left' | 'right', isPressed: boolean) => {
    gameRef.current.keys[dir] = isPressed;
    if (isPressed) {
      gameRef.current.touchTarget = null;
    }
  };

  const currentMeta = SUBJECT_METAS[settings.subject] || SUBJECT_METAS.math;

  return (
    <div
      ref={containerRef}
      dir="ltr"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className="fixed inset-0 w-full h-full overflow-hidden select-none touch-none font-sans z-30"
    >
      {/* Sky Background with dynamic gradient & Day/Night transition */}
      <div
        className="absolute inset-0 transition-colors duration-1000"
        style={{
          background:
            currentTheme === 'day'
              ? `linear-gradient(180deg,
                  hsl(${210 - progressRatio * 40}, ${80 - progressRatio * 20}%, ${24 + progressRatio * 16}%) 0%,
                  hsl(${204 - progressRatio * 30}, ${82 - progressRatio * 25}%, ${46 - progressRatio * 15}%) 35%,
                  hsl(${198 - progressRatio * 20}, ${90 - progressRatio * 30}%, ${68 - progressRatio * 28}%) 70%,
                  hsl(${192 - progressRatio * 15}, ${95 - progressRatio * 35}%, ${88 - progressRatio * 40}%) 100%)`
              : `linear-gradient(180deg,
                  hsl(${230 - progressRatio * 30}, ${60 + progressRatio * 20}%, ${6 + progressRatio * 4}%) 0%,
                  hsl(${220 - progressRatio * 20}, ${50 + progressRatio * 20}%, ${16 - progressRatio * 8}%) 40%,
                  hsl(${200 - progressRatio * 150}, ${50 - progressRatio * 30}%, ${35 - progressRatio * 25}%) 80%,
                  hsl(${190 - progressRatio * 150}, ${60 - progressRatio * 40}%, ${65 - progressRatio * 55}%) 100%)`,
        }}
      >
        {/* Twinkling Stars (Night Sky or High Altitude Space in Day) */}
        <div
          className="absolute inset-0 transition-opacity duration-1000"
          style={{ opacity: currentTheme === 'day' ? Math.max(0, progressRatio - 0.5) * 2 : Math.max(0.1, progressRatio) }}
        >
          {Array.from({ length: 45 }).map((_, i) => (
            <div
              key={i}
              className="absolute rounded-full bg-white animate-pulse"
              style={{
                width: (i % 3) + 1.5,
                height: (i % 3) + 1.5,
                left: `${(i * 19) % 100}%`,
                top: `${(i * 23) % 80}%`,
                animationDuration: `${2 + (i % 4)}s`,
              }}
            />
          ))}
        </div>

        {/* Celestial Body: Radiant Sun in Day Mode vs Mystical Moon in Night Mode */}
        {currentTheme === 'day' ? (
          <div
            className="absolute rounded-full shadow-[0_0_80px_#fde047] transition-all duration-700 pointer-events-none flex items-center justify-center"
            style={{
              left: '9%',
              top: '8%',
              width: `${75 + progressRatio * 30}px`,
              height: `${75 + progressRatio * 30}px`,
              background: 'radial-gradient(circle at 35% 35%, #ffffff, #fef08a 45%, #f59e0b 80%, #d97706)',
            }}
          >
            <div className="w-full h-full rounded-full border-2 border-yellow-200/60 animate-ping opacity-30" />
          </div>
        ) : (
          <div
            className="absolute rounded-full shadow-[0_0_60px_#93c5fd] transition-all duration-700 pointer-events-none"
            style={{
              left: '8%',
              top: '8%',
              width: `${70 + progressRatio * 140}px`,
              height: `${70 + progressRatio * 140}px`,
              opacity: Math.max(0.3, progressRatio * 1.3),
              background: 'radial-gradient(circle at 35% 35%, #ffffff, #cbd5e1 55%, #94a3b8)',
            }}
          >
            <div className="absolute top-[28%] left-[28%] w-[22%] h-[22%] rounded-full bg-slate-400/50" />
            <div className="absolute top-[55%] left-[50%] w-[16%] h-[16%] rounded-full bg-slate-400/40" />
            <div className="absolute top-[35%] left-[62%] w-[12%] h-[12%] rounded-full bg-slate-400/30" />
          </div>
        )}

        {/* Drifting Clouds */}
        <div
          className="absolute inset-0 transition-opacity duration-1000 pointer-events-none"
          style={{ opacity: Math.max(0.1, 1 - progressRatio * 1.2) }}
        >
          <div className={`absolute top-[18%] left-[10%] w-36 h-12 rounded-full blur-[1px] ${currentTheme === 'day' ? 'bg-white/85 shadow-lg' : 'bg-white/70'}`} />
          <div className={`absolute top-[40%] left-[60%] w-52 h-14 rounded-full blur-[1px] ${currentTheme === 'day' ? 'bg-white/75 shadow-lg' : 'bg-white/60'}`} />
          <div className={`absolute top-[65%] left-[25%] w-44 h-12 rounded-full blur-[1px] ${currentTheme === 'day' ? 'bg-white/70 shadow-lg' : 'bg-white/50'}`} />
        </div>
      </div>

      {/* Floating Entities Layer */}
      <div dir="ltr" className="absolute inset-0 pointer-events-none z-10">
        {entities.map((ent) => (
          <div
            key={ent.id}
            className="absolute top-0 left-0 flex items-center justify-center"
            style={{
              left: 0,
              top: 0,
              transform: `translate3d(${ent.x}px, ${ent.y}px, 0)`,
              width: ent.size,
              height: ent.size,
            }}
          >
            {ent.type === 'qorb' ? (
              <div className="w-16 h-16 rounded-full flex items-center justify-center font-black text-3xl bg-gradient-to-tr from-amber-400 via-yellow-200 to-amber-500 text-slate-950 shadow-[0_0_30px_#f59e0b] border-2 border-yellow-200 animate-bounce">
                ؟
              </div>
            ) : ent.type === 'gift' ? (
              <span className="text-3xl sm:text-4xl drop-shadow-[0_0_15px_#fde047] animate-pulse">
                {ent.glyph}
              </span>
            ) : (
              <span className="text-4xl sm:text-5xl drop-shadow-[0_8px_16px_rgba(0,0,0,0.8)]">
                {ent.glyph}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Floating Animated Text (+30, -9%, etc.) */}
      <div dir="ltr" className="absolute inset-0 pointer-events-none z-20">
        {floatTexts.map((ft) => (
          <div
            key={ft.id}
            className={`absolute top-0 left-0 font-black text-base sm:text-lg animate-fade-up ${
              ft.isNegative ? 'text-rose-400 drop-shadow-[0_2px_8px_#e11d48]' : 'text-emerald-300 drop-shadow-[0_2px_8px_#10b981]'
            }`}
            style={{
              left: 0,
              top: 0,
              transform: `translate3d(${ft.x}px, ${ft.y}px, 0)`,
            }}
          >
            {ft.text}
          </div>
        ))}
      </div>

      {/* Hero Avatar Layer Centered with explicit top-0 left-0 and LTR coordinates */}
      <div
        dir="ltr"
        className="absolute top-0 left-0 z-20 pointer-events-none"
        style={{
          left: 0,
          top: 0,
          transform: `translate3d(${heroPos.x}px, ${heroPos.y}px, 0)`,
        }}
      >
        <HeroAvatar
          skinId={userProfile?.heroSkin || 'classic'}
          isBoosting={isBoosting || powerUps.boost > 0}
          isHit={isHeroHit}
          hasShield={powerUps.shield > 0}
          hasMagnet={powerUps.magnet > 0}
          isSputtering={isSputtering}
          isBraking={isBraking}
          vx={heroVelocity.vx}
          vy={heroVelocity.vy}
          size={110}
        />
      </div>

      {/* Top HUD Status Bar (RTL) */}
      <div
        dir="rtl"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerMove={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className="absolute top-0 inset-x-0 z-50 p-3 sm:p-4 bg-gradient-to-b from-slate-950/95 via-slate-950/70 to-transparent flex flex-wrap items-center justify-between gap-2.5 pointer-events-auto"
      >
        {/* Left Stats & Badges */}
        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1.5 rounded-2xl text-xs font-black border flex items-center gap-1.5 shadow-md ${currentMeta.badge}`}
          >
            <span>{currentMeta.icon}</span>
            <span className="hidden sm:inline">{currentMeta.name}</span>
            <span className="text-[10px] text-slate-300 mr-1">
              (الصف {GRADE_NAMES[settings.grade - 1]})
            </span>
          </span>

          {settings.lesson && (
            <span className="px-2.5 py-1 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-500/40 text-[11px] font-black hidden md:inline truncate max-w-[160px]">
              📕 {settings.lesson}
            </span>
          )}

          <span className="px-3 py-1.5 rounded-2xl bg-slate-900/80 border border-slate-700/80 text-amber-300 text-xs font-black flex items-center gap-1 shadow-md">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            <span>{localizeDigits(score, settings.digits)}</span>
          </span>

          {streak >= 2 && (
            <span className="px-3 py-1.5 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-black flex items-center gap-1 animate-pulse shadow-md">
              <Flame className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
              <span>×{localizeDigits(streak, settings.digits)}</span>
            </span>
          )}
        </div>

        {/* Center: Energy & Distance Progress */}
        <div className="flex items-center gap-4 flex-1 max-w-xl justify-center">
          {/* Energy Bar */}
          <div className="flex items-center gap-1.5 min-w-[140px] max-w-[200px] flex-1">
            <Zap
              className={`w-4 h-4 shrink-0 ${
                energy < 25 ? 'text-rose-400 animate-ping' : 'text-amber-400'
              }`}
            />
            <div className="flex-1 h-4 rounded-full bg-slate-950/80 border border-slate-700/80 p-0.5 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 shadow-md ${
                  energy < 25
                    ? 'bg-gradient-to-r from-rose-600 to-red-500 animate-pulse'
                    : 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                }`}
                style={{ width: `${energy}%` }}
              />
            </div>
            <span
              className={`text-xs font-black min-w-[34px] ${
                energy < 25 ? 'text-rose-400 font-extrabold' : 'text-slate-200'
              }`}
            >
              {localizeDigits(Math.round(energy), settings.digits)}٪
            </span>
          </div>

          {/* Distance Bar */}
          <div className="flex items-center gap-1.5 min-w-[150px] max-w-[220px] flex-1">
            <span className="text-xs">🦸</span>
            <div className="flex-1 h-3 rounded-full bg-slate-950/80 border border-slate-700/80 relative overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-400 to-yellow-300 transition-all duration-200"
                style={{ width: `${progressRatio * 100}%` }}
              />
            </div>
            <span className="text-xs">🌙</span>
            <span className="text-[11px] font-black text-amber-300 min-w-[55px]">
              {localizeDigits(Math.round(distance), settings.digits)}م
            </span>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {/* Technical Glitch Recovery Button */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              handleGlitchFix();
            }}
            className="px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-black flex items-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer"
            title="تحديث وإصلاح أي خلل فني في حركة البطل ومسار الطيران"
          >
            <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden md:inline">إصلاح الخلل 🔄</span>
          </button>

          {/* Day / Night Theme Toggle */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              sound.click();
              setCurrentTheme((prev) => (prev === 'day' ? 'night' : 'day'));
            }}
            className={`p-2 rounded-xl border transition-all cursor-pointer ${
              currentTheme === 'day'
                ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200 shadow-sm'
                : 'bg-indigo-950/80 text-indigo-300 border-indigo-500/30 hover:bg-indigo-900'
            }`}
            title={currentTheme === 'day' ? 'التحويل للوضع الليلي' : 'التحويل للوضع النهاري'}
          >
            {currentTheme === 'day' ? (
              <Sun className="w-4 h-4 text-amber-600 fill-amber-500" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-300" />
            )}
          </button>

          {/* Pause / Resume Toggle */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              sound.click();
              setIsPaused((prev) => !prev);
            }}
            className="p-2 rounded-xl bg-slate-900/90 border border-slate-700 hover:bg-slate-800 text-slate-200 transition-all shadow-md cursor-pointer"
            title={isPaused ? 'استئناف' : 'إيقاف مؤقت'}
          >
            {isPaused ? <Play className="w-4 h-4 fill-slate-200 text-emerald-400" /> : <Pause className="w-4 h-4" />}
          </button>

          {/* Sound Mute Toggle */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              const next = !muted;
              setMuted(next);
              sound.setMuted(next);
              sound.click();
            }}
            className="p-2 rounded-xl bg-slate-900/90 border border-slate-700 hover:bg-slate-800 text-slate-200 transition-all shadow-md cursor-pointer"
            title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>

          {/* Exit / End Game Button */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              sound.click();
              setIsPaused(true);
              setIsExitConfirmOpen(true);
            }}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:brightness-110 text-white border border-rose-500/50 text-xs font-black flex items-center gap-1.5 shadow-lg shadow-rose-600/30 transition-all active:scale-95 cursor-pointer"
            title="إنهاء اللعبة والعودة للصفحة الرئيسية"
          >
            <Home className="w-4 h-4 text-white" />
            <span>إنهاء اللعبة 🚪</span>
          </button>
        </div>
      </div>

      {/* Glitch Fix Notification Toast */}
      {glitchToast && (
        <div dir="rtl" className="absolute top-20 inset-x-0 z-50 flex justify-center pointer-events-none px-4 animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="bg-emerald-600/95 text-white border border-emerald-400 px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2 text-xs font-black backdrop-blur-md">
            <span>{glitchToast}</span>
          </div>
        </div>
      )}

      {/* Near-Fall Perseverance Advice Banner (نصيحة الأبطال ضد اليأس قبل السقوط) */}
      {energy <= 22 && !isQModalOpen && !isPaused && !isExitConfirmOpen && (
        <div dir="rtl" className="absolute top-20 inset-x-0 z-40 flex justify-center px-4 pointer-events-auto animate-in fade-in slide-in-from-top-3 duration-200">
          <div className="max-w-2xl w-full bg-gradient-to-r from-amber-950/95 via-slate-900/95 to-rose-950/95 border-2 border-amber-400/80 p-3 sm:p-4 rounded-3xl shadow-[0_0_30px_rgba(245,158,11,0.4)] backdrop-blur-md flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-100">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="text-2xl sm:text-3xl animate-bounce shrink-0">🌟</span>
              <div className="space-y-0.5 text-right">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-amber-300">طاقة منخفضة! نصيحة الأبطال: لا تيأس أبداً!</span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-bold animate-pulse">
                    خطر السقوط ⚠️
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-200 font-bold leading-relaxed">
                  {activeAdvice}
                </p>
              </div>
            </div>

            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                triggerQuestionModal();
              }}
              className="shrink-0 px-4 py-2 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-lg shadow-orange-500/30 hover:brightness-110 active:scale-95 transition-all cursor-pointer"
            >
              <Zap className="w-4 h-4 fill-slate-950" />
              <span>أجب سؤالاً لإنقاذ طاقتك! ⚡</span>
            </button>
          </div>
        </div>
      )}

      {/* 4-Way Virtual Maneuver Joystick Pad (Bottom-Left) */}
      <div className="absolute bottom-5 left-5 z-30 pointer-events-auto">
        <div className="relative w-36 h-36 bg-slate-900/60 backdrop-blur-md rounded-full border border-slate-700/80 p-2 shadow-2xl flex items-center justify-center">
          {/* UP Button */}
          <button
            onPointerDown={() => handleDirectionPress('up', true)}
            onPointerUp={() => handleDirectionPress('up', false)}
            onPointerLeave={() => handleDirectionPress('up', false)}
            className="absolute top-1 left-1/2 -translate-x-1/2 w-10 h-10 rounded-xl bg-slate-800/90 hover:bg-amber-500 hover:text-slate-950 active:bg-amber-400 active:scale-95 text-slate-200 flex items-center justify-center border border-slate-700 shadow-md transition-all"
            title="مناورة للأعلى (صعود)"
          >
            <ArrowUp className="w-5 h-5" />
          </button>

          {/* DOWN Button */}
          <button
            onPointerDown={() => handleDirectionPress('down', true)}
            onPointerUp={() => handleDirectionPress('down', false)}
            onPointerLeave={() => handleDirectionPress('down', false)}
            className="absolute bottom-1 left-1/2 -translate-x-1/2 w-10 h-10 rounded-xl bg-slate-800/90 hover:bg-amber-500 hover:text-slate-950 active:bg-amber-400 active:scale-95 text-slate-200 flex items-center justify-center border border-slate-700 shadow-md transition-all"
            title="مناورة للأسفل (هبوط)"
          >
            <ArrowDown className="w-5 h-5" />
          </button>

          {/* FORWARD (Rush Left) Button */}
          <button
            onPointerDown={() => handleDirectionPress('left', true)}
            onPointerUp={() => handleDirectionPress('left', false)}
            onPointerLeave={() => handleDirectionPress('left', false)}
            className="absolute left-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-slate-800/90 hover:bg-cyan-500 hover:text-slate-950 active:bg-cyan-400 active:scale-95 text-slate-200 flex items-center justify-center border border-slate-700 shadow-md transition-all"
            title="مناورة للأمام (اندفاع سريع)"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {/* BACKWARD (Airbrake Right) Button */}
          <button
            onPointerDown={() => handleDirectionPress('right', true)}
            onPointerUp={() => handleDirectionPress('right', false)}
            onPointerLeave={() => handleDirectionPress('right', false)}
            className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-slate-800/90 hover:bg-rose-500 hover:text-slate-950 active:bg-rose-400 active:scale-95 text-slate-200 flex items-center justify-center border border-slate-700 shadow-md transition-all"
            title="مناورة للخلف (فرملة وتراجع)"
          >
            <ArrowRight className="w-5 h-5" />
          </button>

          {/* Center Hub Indicator */}
          <div className="w-8 h-8 rounded-full bg-slate-950/80 border border-slate-700 flex items-center justify-center text-[10px] text-amber-400 font-bold">
            🎮
          </div>
        </div>
      </div>

      {/* Action Buttons & Power-ups (Bottom-Right) */}
      <div className="absolute bottom-5 right-5 z-30 flex flex-col sm:flex-row items-end sm:items-center gap-2.5 pointer-events-auto">
        {shieldCount > 0 && (
          <button
            onClick={handleActivateShield}
            disabled={powerUps.shield > 0}
            className="px-4 py-3 rounded-2xl bg-cyan-500/20 border border-cyan-400/60 text-cyan-300 text-xs font-black flex items-center gap-1.5 shadow-lg backdrop-blur-md active:scale-95 disabled:opacity-40 transition-all hover:bg-cyan-500/30"
          >
            <Shield className="w-4 h-4" />
            <span>درع 🛡️ (×{localizeDigits(shieldCount, settings.digits)})</span>
          </button>
        )}

        <button
          onPointerDown={() => {
            gameRef.current.powerUps.boost = 2.0;
            setIsBoosting(true);
            sound.boost();
          }}
          onPointerUp={() => setIsBoosting(false)}
          className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-slate-950 text-xs font-black flex items-center gap-2 shadow-xl shadow-orange-500/30 active:scale-95 hover:brightness-110 transition-all"
        >
          <Zap className="w-4 h-4 fill-slate-950" />
          <span>نفاث سرعة 🚀 (Space)</span>
        </button>
      </div>

      {/* Exit Confirmation Dialog */}
      {isExitConfirmOpen && (
        <div dir="rtl" className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="p-6 sm:p-8 rounded-3xl bg-slate-900 border border-slate-700/90 text-center space-y-5 shadow-2xl max-w-md w-full mx-auto text-slate-100">
            <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center mx-auto text-rose-400 shadow-inner">
              <Home className="w-8 h-8" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xl font-black text-slate-100">إنهاء اللعبة والعودة للرئيسية؟</h3>
              <p className="text-xs sm:text-sm text-slate-300">
                هل ترغب في إنهاء رحلة الطيران الحالية والرجوع إلى شاشة الإعدادات واختيار الدروس؟
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setIsExitConfirmOpen(false);
                  setIsPaused(false);
                }}
                className="flex-1 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-extrabold text-xs sm:text-sm transition-all shadow-md active:scale-95 cursor-pointer"
              >
                ▶️ استئناف ومتابعة الطيران
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setIsExitConfirmOpen(false);
                  onExitToSetup();
                }}
                className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-rose-600 to-red-600 hover:brightness-110 text-white font-black text-xs sm:text-sm transition-all shadow-lg shadow-rose-600/30 active:scale-95 cursor-pointer"
              >
                🚪 إنهاء اللعبة الآن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Overlay Tag */}
      {isPaused && !isQModalOpen && !isExitConfirmOpen && (
        <div dir="rtl" className="absolute inset-0 z-40 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center gap-4 animate-in fade-in">
          <div className="p-6 rounded-3xl bg-slate-900 border border-slate-700 text-center space-y-4 shadow-2xl max-w-sm w-full mx-4">
            <span className="text-4xl block animate-pulse">⏸️</span>
            <h3 className="text-xl font-black text-slate-100">اللعبة متوقفة مؤقتاً</h3>
            <p className="text-xs text-slate-400">يمكنك متابعة الطيران أو الرجوع للقائمة الرئيسية لاختيار درس آخر.</p>
            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={() => {
                  sound.click();
                  setIsPaused(false);
                }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-slate-950 font-black text-sm shadow-lg hover:brightness-110 active:scale-95 transition-all cursor-pointer"
              >
                ▶️ متابعة الطيران
              </button>
              <button
                onClick={() => {
                  sound.click();
                  handleGlitchFix();
                  setIsPaused(false);
                }}
                className="w-full py-2.5 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-amber-400" />
                <span>🔄 إصلاح الخلل الفني وإعادة تموضع البطل</span>
              </button>
              {onRestartGame && (
                <button
                  onClick={() => {
                    sound.click();
                    setIsPaused(false);
                    onRestartGame();
                  }}
                  className="w-full py-2.5 rounded-2xl bg-indigo-600/30 hover:bg-indigo-600/40 text-indigo-200 border border-indigo-500/50 font-bold text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4 text-indigo-400" />
                  <span>🔄 إعادة بدء الجولة من البداية</span>
                </button>
              )}
              <button
                onClick={() => {
                  sound.click();
                  onExitToSetup();
                }}
                className="w-full py-2.5 rounded-2xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40 font-bold text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
              >
                <Home className="w-4 h-4 text-rose-400" />
                <span>🚪 إنهاء اللعبة والعودة للرئيسية</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Question Modal */}
      {isQModalOpen && currentQuestion && (
        <div dir="rtl" className="absolute inset-0 z-50 p-4 bg-slate-950/85 backdrop-blur-md flex items-center justify-center animate-in zoom-in-95 duration-200">
          <div className="relative w-full max-w-xl bg-slate-900/95 border border-slate-700/90 rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col gap-4 text-slate-100">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  <HelpCircle className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-black text-amber-300">
                    سؤال في مسار الطيران ❓
                  </h3>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <span>سؤال #{localizeDigits(questionsAnsweredTotal, settings.digits)}</span>
                    {settings.lesson && (
                      <span className="text-purple-300 font-bold">• درس: {settings.lesson}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* 50% Lifeline Button */}
              <button
                onClick={handleUseFifty}
                disabled={fiftyCards <= 0 || selectedOption !== null || eliminatedOptions.length > 0}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-md disabled:opacity-40 disabled:grayscale transition-all hover:scale-105 active:scale-95"
              >
                <span>🎫</span>
                <span>حذف إجابتين (50٪)</span>
                <span className="text-[10px] bg-slate-950/20 px-1.5 py-0.5 rounded-md">
                  ×{localizeDigits(fiftyCards, settings.digits)}
                </span>
              </button>
            </div>

            {/* Timer Progress Track */}
            {settings.timeLimit > 0 && (
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-100 ${
                    qTimeLeft < 5 ? 'bg-rose-500 animate-pulse' : 'bg-gradient-to-r from-cyan-400 to-emerald-400'
                  }`}
                  style={{ width: `${(qTimeLeft / settings.timeLimit) * 100}%` }}
                />
              </div>
            )}

            {/* Question Text */}
            <div className="py-2 text-base sm:text-xl font-black text-slate-100 leading-relaxed text-right">
              {currentQuestion.q}
            </div>

            {/* 4 Choices Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentQuestion.options.map((opt, idx) => {
                const isEliminated = eliminatedOptions.includes(idx);
                const isPicked = selectedOption === idx;
                const isCorrect = idx === currentQuestion.answer;
                const showSolution = selectedOption !== null;

                const letters = ['أ', 'ب', 'ج', 'د'];

                return (
                  <button
                    key={idx}
                    disabled={selectedOption !== null || isEliminated}
                    onClick={() => handleAnswerQuestion(idx)}
                    className={`p-3.5 rounded-2xl border text-right flex items-center gap-3 transition-all ${
                      isEliminated
                        ? 'opacity-0 pointer-events-none'
                        : showSolution
                        ? isCorrect
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 shadow-lg shadow-emerald-500/20 scale-[1.02]'
                          : isPicked
                          ? 'bg-rose-500/20 border-rose-400 text-rose-200 shadow-lg'
                          : 'bg-slate-950/40 border-slate-800 opacity-50'
                        : 'bg-slate-950/60 border-slate-700/80 hover:border-cyan-400 hover:bg-slate-800/80 text-slate-200 hover:scale-[1.01]'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                        showSolution && isCorrect
                          ? 'bg-emerald-400 text-slate-950'
                          : showSolution && isPicked
                          ? 'bg-rose-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {letters[idx]}
                    </span>
                    <span className="font-bold text-sm sm:text-base flex-1 leading-snug">
                      {opt}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Answer Feedback Banner */}
            {qFeedback && (
              <div
                className={`p-3 rounded-2xl text-xs sm:text-sm font-extrabold text-center animate-in fade-in duration-200 ${
                  qFeedback.isCorrect
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                    : 'bg-rose-500/15 text-rose-300 border border-rose-500/40'
                }`}
              >
                {qFeedback.text}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
