import React, { useEffect, useState } from 'react';
import { User, Award, Zap, CheckCircle2, X, Sparkles, Shield, Save, HardDrive } from 'lucide-react';
import { UserProfile } from '../types/game';
import { updateLocalUserProfile } from '../lib/localStore';
import { HERO_SKINS, HeroAvatar } from './HeroAvatar';
import { localizeDigits } from '../data/questionBanks';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  userProfile: UserProfile | null;
  onProfileUpdated: (updated: UserProfile) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  userProfile,
  onProfileUpdated,
}) => {
  const [selectedSkin, setSelectedSkin] = useState(userProfile?.heroSkin || 'classic');
  const [nameInput, setNameInput] = useState(userProfile?.displayName || 'البطل الطائر');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (isOpen && userProfile) {
      setSelectedSkin(userProfile.heroSkin || 'classic');
      setNameInput(userProfile.displayName || 'البطل الطائر');
      setSavedNotice(false);
    }
  }, [isOpen, userProfile]);

  if (!isOpen) return null;

  const handleSaveName = () => {
    const cleanName = nameInput.trim() || 'البطل الطائر';
    const updated = updateLocalUserProfile({
      displayName: cleanName,
      heroSkin: selectedSkin,
    });
    onProfileUpdated(updated);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleSaveSkin = (skinId: string) => {
    setSelectedSkin(skinId);
    const cleanName = nameInput.trim() || 'البطل الطائر';
    const updated = updateLocalUserProfile({
      heroSkin: skinId,
      displayName: cleanName,
    });
    onProfileUpdated(updated);
  };

  // Level computation: Every 100 XP is a level
  const xp = userProfile?.xp || 0;
  const level = Math.floor(xp / 100) + 1;
  const currentLevelProgress = xp % 100;

  const totalQuestions = (userProfile?.correctAnswers || 0) + (userProfile?.wrongAnswers || 0);
  const accuracy = totalQuestions > 0 ? Math.round(((userProfile?.correctAnswers || 0) / totalQuestions) * 100) : 0;

  const achievements = [
    { title: 'أول إقلاع 🛫', desc: 'إكمال أول رحلة طيران', unlocked: (userProfile?.totalGames || 0) >= 1 },
    { title: 'هبوط قمري 🌕', desc: 'الوصول إلى القمر بنجاح', unlocked: (userProfile?.bestScore || 0) >= 100 },
    { title: 'عالم فذ 🎓', desc: 'الإجابة على 20 سؤالاً بشكل صحيح', unlocked: (userProfile?.correctAnswers || 0) >= 20 },
    { title: 'طيار نفاث 🚀', desc: 'قطع مسافة إجمالية تتجاوز 3000م', unlocked: (userProfile?.totalDistance || 0) >= 3000 },
    { title: 'بطل لا يُقهر 👑', desc: 'الوصول إلى المستوى 5 أو أعلى', unlocked: level >= 5 },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
              <User className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">
                ملف البطل وتخصيص الزي 🦸
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                إحصائياتك وإنجازاتك المحفوظة محلياً واختيار هيئة البطل المفضلة
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* User Status Card */}
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4 w-full sm:w-auto">
                <div className="w-16 h-16 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center overflow-hidden shrink-0 shadow-lg">
                  <HeroAvatar skinId={selectedSkin} size={64} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-black truncate">{userProfile?.displayName || 'البطل الطائر'}</h3>
                    <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-bold border border-cyan-500/30">
                      مستوى {localizeDigits(level)}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-400 mt-0.5 flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5" />
                    <span>حفظ محلي على جهازك (يعمل بدون إنترنت)</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="اكتب اسم البطل..."
                maxLength={30}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm font-bold text-slate-100 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={handleSaveName}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg shadow-cyan-500/20 transition-all"
              >
                <Save className="w-4 h-4" />
                <span>{savedNotice ? 'تم الحفظ ✓' : 'حفظ الاسم'}</span>
              </button>
            </div>
          </div>

          {/* Level Progress Bar */}
          <div className="p-4 rounded-2xl bg-slate-950/40 border border-slate-800 space-y-2">
            <div className="flex justify-between text-xs font-bold text-slate-300">
              <span className="flex items-center gap-1.5 text-cyan-400">
                <Sparkles className="w-3.5 h-3.5" />
                المستوى {localizeDigits(level)}
              </span>
              <span>
                {localizeDigits(currentLevelProgress)} / {localizeDigits(100)} نقطة خبرة (XP)
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-slate-800 overflow-hidden border border-slate-700/60 p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500 transition-all duration-500 shadow-[0_0_12px_#22d3ee]"
                style={{ width: `${currentLevelProgress}%` }}
              />
            </div>
          </div>

          {/* Stats Grid */}
          <div>
            <h4 className="text-sm font-extrabold text-slate-300 mb-3 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              إحصائيات الطيران والأسئلة
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-2xl bg-slate-950/40 border border-slate-800 text-center">
                <span className="block text-xl sm:text-2xl font-black text-amber-400">
                  {localizeDigits(userProfile?.bestScore || 0)}
                </span>
                <span className="text-[11px] font-bold text-slate-400">أعلى نتيجة ⭐</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/40 border border-slate-800 text-center">
                <span className="block text-xl sm:text-2xl font-black text-cyan-400">
                  {localizeDigits(userProfile?.totalDistance || 0)}م
                </span>
                <span className="text-[11px] font-bold text-slate-400">إجمالي المسافة 🛣️</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/40 border border-slate-800 text-center">
                <span className="block text-xl sm:text-2xl font-black text-emerald-400">
                  {localizeDigits(userProfile?.correctAnswers || 0)}
                </span>
                <span className="text-[11px] font-bold text-slate-400">إجابات صحيحة ✅</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/40 border border-slate-800 text-center">
                <span className="block text-xl sm:text-2xl font-black text-indigo-400">
                  {localizeDigits(accuracy)}٪
                </span>
                <span className="text-[11px] font-bold text-slate-400">دقة الإجابات 🎯</span>
              </div>
            </div>
          </div>

          {/* Hero Skin Customization */}
          <div>
            <h4 className="text-sm font-extrabold text-slate-300 mb-3 flex items-center gap-2">
              <Shield className="w-4 h-4 text-cyan-400" />
              اختر مظهر بطلك الطائر
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {Object.values(HERO_SKINS).map((skin) => {
                const isSelected = selectedSkin === skin.id;
                return (
                  <button
                    key={skin.id}
                    onClick={() => handleSaveSkin(skin.id)}
                    className={`p-3 rounded-2xl border text-center flex flex-col items-center gap-2 transition-all relative ${
                      isSelected
                        ? 'bg-cyan-500/15 border-cyan-400 shadow-lg shadow-cyan-500/10 scale-[1.02]'
                        : 'bg-slate-950/40 border-slate-800 hover:border-slate-700 hover:bg-slate-800/40'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-2 right-2 text-cyan-400">
                        <CheckCircle2 className="w-4 h-4" />
                      </span>
                    )}
                    <HeroAvatar skinId={skin.id} size={70} />
                    <span className="font-black text-xs text-slate-200">{skin.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Achievements */}
          <div>
            <h4 className="text-sm font-extrabold text-slate-300 mb-3 flex items-center gap-2">
              <Award className="w-4 h-4 text-yellow-400" />
              أوسمة الإنجازات
            </h4>
            <div className="space-y-2">
              {achievements.map((ach, idx) => (
                <div
                  key={idx}
                  className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${
                    ach.unlocked
                      ? 'bg-amber-500/10 border-amber-500/40 text-slate-100'
                      : 'bg-slate-950/20 border-slate-800/50 text-slate-500 opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{ach.title.split(' ')[1] || '🎖️'}</span>
                    <div>
                      <div className="font-extrabold text-sm">{ach.title}</div>
                      <div className="text-xs text-slate-400">{ach.desc}</div>
                    </div>
                  </div>
                  <span className="text-xs font-bold">
                    {ach.unlocked ? '✨ مكتمل' : '🔒 مقفل'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
