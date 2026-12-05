import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Trophy, RefreshCw, Home, Compass, Star, Flame, CheckCircle2, Gift, CloudLightning, Award } from 'lucide-react';
import { GameSettings, GameStats, UserProfile } from '../types/game';
import { submitLocalLeaderboardScore, updateLocalUserProfile, logLocalGameSession } from '../lib/localStore';
import { localizeDigits } from '../data/questionBanks';

interface GameOverModalProps {
  isOpen: boolean;
  won: boolean;
  stats: GameStats;
  settings: GameSettings;
  userProfile: UserProfile | null;
  onProfileUpdated?: (updated: UserProfile) => void;
  onPlayAgain: () => void;
  onHome: () => void;
  onOpenLeaderboard: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  isOpen,
  won,
  stats,
  settings,
  userProfile,
  onProfileUpdated,
  onPlayAgain,
  onHome,
  onOpenLeaderboard,
}) => {
  useEffect(() => {
    if (isOpen) {
      if (won) {
        try {
          confetti({
            particleCount: 120,
            spread: 80,
            origin: { y: 0.6 },
            colors: ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#a855f7'],
          });
        } catch (e) {}
      }

      const accuracy =
        stats.correct + stats.wrong > 0
          ? Math.round((stats.correct / (stats.correct + stats.wrong)) * 100)
          : 0;

      const userId = userProfile?.uid || 'local_hero';
      const displayName = userProfile?.displayName || 'البطل الطائر';

      // 1. Submit Local Leaderboard
      submitLocalLeaderboardScore({
        userId,
        displayName,
        photoURL: userProfile?.photoURL || '',
        heroSkin: userProfile?.heroSkin || 'classic',
        subject: settings.subject,
        grade: settings.grade,
        score: stats.score,
        distance: Math.round(stats.distance),
        accuracy,
        maxStreak: stats.bestStreak,
        won,
        createdAt: new Date().toISOString(),
      });

      // 2. Update Local Profile XP & Stats
      const xpGained = stats.score + (won ? 50 : 10) + stats.correct * 5;
      const newXp = (userProfile?.xp || 0) + xpGained;
      const newLevel = Math.floor(newXp / 100) + 1;

      const updatedProfile = updateLocalUserProfile({
        xp: newXp,
        level: newLevel,
        bestScore: Math.max(userProfile?.bestScore || 0, stats.score),
        totalGames: (userProfile?.totalGames || 0) + 1,
        totalDistance: (userProfile?.totalDistance || 0) + Math.round(stats.distance),
        correctAnswers: (userProfile?.correctAnswers || 0) + stats.correct,
        wrongAnswers: (userProfile?.wrongAnswers || 0) + stats.wrong,
      });

      if (onProfileUpdated) {
        onProfileUpdated(updatedProfile);
      }

      // 3. Log Session Locally
      logLocalGameSession({
        userId,
        subject: settings.subject,
        grade: settings.grade,
        lesson: settings.lesson,
        score: stats.score,
        distance: Math.round(stats.distance),
        maxStreak: stats.bestStreak,
        correctCount: stats.correct,
        wrongCount: stats.wrong,
        giftsCount: stats.giftsCollected,
        hitsCount: stats.hitsTaken,
        won,
      });
    }
  }, [isOpen, won]);

  if (!isOpen) return null;

  const totalQ = stats.correct + stats.wrong;
  const accuracy = totalQ > 0 ? Math.round((stats.correct / totalQ) * 100) : 0;
  const xpEarned = stats.score + (won ? 50 : 10) + stats.correct * 5;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in zoom-in duration-300">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-700/80 rounded-3xl p-6 sm:p-7 shadow-2xl text-center text-slate-100 overflow-hidden">
        {/* Glow ambient background */}
        <div
          className={`absolute -top-24 -inset-x-10 h-48 rounded-full blur-3xl opacity-30 ${
            won ? 'bg-amber-400' : 'bg-rose-500'
          }`}
        />

        {/* Big Animated Icon */}
        <div className="relative inline-block mb-3">
          <span className="text-6xl sm:text-7xl block animate-bounce">
            {won ? '🌕' : '🪂'}
          </span>
        </div>

        {/* Title */}
        <h2
          className={`text-2xl sm:text-3xl font-black mb-2 ${
            won
              ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-500 bg-clip-text text-transparent'
              : 'text-rose-400'
          }`}
        >
          {won ? 'هبط البطل على سطح القمر! 🎉' : 'نفدت طاقة البطل وهبط اضطرارياً!'}
        </h2>

        {/* Subtitle */}
        <p className="text-xs sm:text-sm text-slate-300 max-w-sm mx-auto mb-4">
          {won
            ? `رحلة أسطورية مذهلة! قطعت ${localizeDigits(Math.round(stats.distance))} متراً وتغلبت على كل النيازك والسحب الرعدية.`
            : 'لا بأس يا بطل… استنزاف طاقة الطيران وارد في أي مغامرة! العبرة فيمن ينهض ويواصل المحاولة.'}
        </p>

        {/* Motivational Advice Against Despair on Defeat */}
        {!won && (
          <div className="mb-5 p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-purple-500/15 border border-amber-500/40 text-right space-y-1.5 shadow-lg animate-in fade-in">
            <div className="flex items-center gap-2 text-xs font-black text-amber-300">
              <span className="text-base">🌟</span>
              <span>نصيحة الأبطال: لا تيأس أبداً!</span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed font-bold">
              «السقوط في الطيران ليس هزيمة، بل فرصة لتنطلق في المحاولة التالية بخبرة أكبر وتركيز أقوى. الأبطال الحقيقيون هم من ينهضون بعد كل عثرة ويواصلون التحليق نحو النجوم! 💪🚀»
            </p>
          </div>
        )}

        {/* XP Earned Banner */}
        <div className="mb-5 p-3 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-between text-xs font-bold text-amber-300">
          <span className="flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-400" />
            نقاط الخبرة المكتسبة (XP)
          </span>
          <span className="text-base font-black text-amber-200">
            +{localizeDigits(xpEarned)} XP
          </span>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-6 text-slate-200">
          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800">
            <span className="block text-xl font-black text-amber-400">
              {localizeDigits(stats.score)}
            </span>
            <span className="text-[11px] font-bold text-slate-400 flex items-center justify-center gap-1">
              <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
              النقاط
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800">
            <span className="block text-xl font-black text-cyan-400">
              {localizeDigits(Math.round(stats.distance))}م
            </span>
            <span className="text-[11px] font-bold text-slate-400 flex items-center justify-center gap-1">
              <Compass className="w-3 h-3 text-cyan-400" />
              المسافة
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800">
            <span className="block text-xl font-black text-emerald-400">
              {localizeDigits(stats.correct)}
            </span>
            <span className="text-[11px] font-bold text-slate-400 flex items-center justify-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              صحيحة
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800">
            <span className="block text-xl font-black text-indigo-400">
              {localizeDigits(accuracy)}٪
            </span>
            <span className="text-[11px] font-bold text-slate-400 flex items-center justify-center gap-1">
              <Flame className="w-3 h-3 text-rose-400" />
              الدقة
            </span>
          </div>

          <div className="p-2.5 rounded-2xl bg-slate-950/40 border border-slate-800 text-[11px] font-bold text-slate-300 flex items-center justify-center gap-1.5">
            <Gift className="w-3.5 h-3.5 text-pink-400" />
            <span>هدايا: {localizeDigits(stats.giftsCollected)}</span>
          </div>

          <div className="p-2.5 rounded-2xl bg-slate-950/40 border border-slate-800 text-[11px] font-bold text-slate-300 flex items-center justify-center gap-1.5">
            <CloudLightning className="w-3.5 h-3.5 text-amber-400" />
            <span>اصطدامات: {localizeDigits(stats.hitsTaken)}</span>
          </div>

          <div className="p-2.5 rounded-2xl bg-slate-950/40 border border-slate-800 text-[11px] font-bold text-slate-300 flex items-center justify-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-orange-400" />
            <span>أفضل تتابع: {localizeDigits(stats.bestStreak)}</span>
          </div>

          <div className="p-2.5 rounded-2xl bg-slate-950/40 border border-slate-800 text-[11px] font-bold text-emerald-400 flex items-center justify-center gap-1">
            <span>💾 تم الحفظ محلياً</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={onPlayAgain}
            className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-xl shadow-amber-500/20 transition-all hover:scale-[1.02]"
          >
            <RefreshCw className="w-4 h-4" />
            رحلة طيران جديدة
          </button>

          <button
            onClick={onOpenLeaderboard}
            className="py-3.5 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-extrabold text-sm flex items-center justify-center gap-1.5 transition-all"
          >
            <Trophy className="w-4 h-4 text-amber-400" />
            المتصدرون
          </button>

          <button
            onClick={onHome}
            className="py-3.5 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-extrabold text-sm flex items-center justify-center gap-1.5 transition-all"
          >
            <Home className="w-4 h-4" />
            الرئيسية
          </button>
        </div>
      </div>
    </div>
  );
};
