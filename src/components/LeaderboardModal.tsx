import React, { useEffect, useState } from 'react';
import { Trophy, Star, Flame, Compass, RefreshCw, X, User } from 'lucide-react';
import { LeaderboardEntry, SubjectId } from '../types/game';
import { fetchLocalLeaderboard } from '../lib/localStore';
import { SUBJECT_METAS, localizeDigits } from '../data/questionBanks';

interface LeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserId?: string;
  defaultSubject?: SubjectId | 'all';
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  isOpen,
  onClose,
  currentUserId,
  defaultSubject = 'all',
}) => {
  const [subject, setSubject] = useState<string>(defaultSubject);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const loadScores = (subj: string) => {
    setLoading(true);
    const data = fetchLocalLeaderboard(subj === 'all' ? undefined : subj, 30);
    setEntries(data);
    setLoading(false);
  };

  useEffect(() => {
    if (isOpen) {
      loadScores(subject);
    }
  }, [isOpen, subject]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-500 bg-clip-text text-transparent">
                لوحة الأبطال المحلية 🏆
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                أعلى الأرقام القياسية المسجلة على جهازك (بدون إنترنت)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => loadScores(subject)}
              disabled={loading}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
              title="تحديث اللوحة"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="p-3 border-b border-slate-800/80 bg-slate-950/40 overflow-x-auto flex gap-2 no-scrollbar">
          <button
            onClick={() => setSubject('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${
              subject === 'all'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : 'bg-slate-800/80 hover:bg-slate-800 text-slate-300'
            }`}
          >
            🌍 كل المواد والتحديات
          </button>
          {Object.values(SUBJECT_METAS).map((s) => (
            <button
              key={s.id}
              onClick={() => setSubject(s.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                subject === s.id
                  ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-md'
                  : 'bg-slate-800/80 hover:bg-slate-800 text-slate-300'
              }`}
            >
              <span>{s.icon}</span>
              <span>{s.name}</span>
            </button>
          ))}
        </div>

        {/* Content List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-400">
              <RefreshCw className="w-8 h-8 animate-spin text-amber-400" />
              <p className="font-semibold text-sm">جاري جلب قائمة الأبطال المتصدرين...</p>
            </div>
          ) : entries.length === 0 ? (
            <div className="text-center py-16 text-slate-400">
              <Trophy className="w-12 h-12 mx-auto mb-3 opacity-30 text-amber-400" />
              <p className="font-bold text-base text-slate-300">لا توجد أرقام قياسية مسجلة بعد لهذه الفئة</p>
              <p className="text-xs text-slate-500 mt-1">كن أول بطل يهبط على القمر ويسجل اسمه هنا!</p>
            </div>
          ) : (
            entries.map((entry, idx) => {
              const isCurrentUser = currentUserId && entry.userId === currentUserId;
              const isTop3 = idx < 3;
              const rankIcons = ['🥇', '🥈', '🥉'];

              return (
                <div
                  key={entry.id || idx}
                  className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all ${
                    isCurrentUser
                      ? 'bg-amber-500/10 border-amber-500/50 shadow-lg shadow-amber-500/10'
                      : isTop3
                      ? 'bg-slate-800/60 border-slate-700/80'
                      : 'bg-slate-900/40 border-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 text-center font-black text-base sm:text-lg ${
                        idx === 0
                          ? 'text-amber-400 scale-110'
                          : idx === 1
                          ? 'text-slate-300'
                          : idx === 2
                          ? 'text-amber-600'
                          : 'text-slate-500'
                      }`}
                    >
                      {isTop3 ? rankIcons[idx] : `#${localizeDigits(idx + 1)}`}
                    </span>

                    <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                      {entry.photoURL ? (
                        <img src={entry.photoURL} alt={entry.displayName} className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-5 h-5 text-slate-400" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm sm:text-base truncate text-slate-100">
                          {entry.displayName}
                        </span>
                        {isCurrentUser && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-bold border border-amber-500/40">
                            أنت
                          </span>
                        )}
                        {entry.won && (
                          <span className="text-xs" title="وصل إلى القمر">
                            🌕
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                        <span className="flex items-center gap-1">
                          <Compass className="w-3 h-3 text-cyan-400" />
                          {localizeDigits(entry.distance)}م
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Flame className="w-3 h-3 text-rose-400" />
                          تتابع {localizeDigits(entry.maxStreak)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-left shrink-0 pl-2">
                    <div className="flex items-center gap-1 font-black text-base sm:text-lg text-amber-300">
                      <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                      <span>{localizeDigits(entry.score)}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 font-semibold">
                      دقة {localizeDigits(Math.round(entry.accuracy || 0))}٪
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/80 text-center text-xs text-slate-400">
          تُحدّث اللوحة تلقائياً بعد كل رحلة طيران ناجحة 🚀
        </div>
      </div>
    </div>
  );
};
