import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Smartphone, Share, PlusSquare, X, MonitorSmartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  isDay?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ isDay = true }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showGuide]);

  // If already running as an installed PWA, hide the button
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const modalContent = showGuide ? (
    <div
      dir="rtl"
      onClick={() => setShowGuide(false)}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 p-6 shadow-2xl text-slate-100 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <MonitorSmartphone className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-black text-white">
              {isIOS ? 'تثبيت على iPhone / iPad' : 'تثبيت التطبيق على جهازك'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIOS ? (
          <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
            <p>لتثبيت اللعبة وتشغيلها بدون إنترنت على جهازك:</p>
            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center gap-3">
              <Share className="w-5 h-5 text-cyan-400 shrink-0" />
              <span>
                ١. اضغط على زر <strong className="text-white">المشاركة (Share)</strong> في شريط Safari.
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center gap-3">
              <PlusSquare className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>
                ٢. مرّر للأسفل واختر <strong className="text-white">إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
            <p>اللعبة مهيأة بالكامل للعمل بدون إنترنت (PWA) ويمكن تثبيتها كتطبيق مستقل:</p>
            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center gap-3">
              <Smartphone className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>
                في Chrome أو Edge: افتح قائمة المتصفح <strong className="text-white">(⋮)</strong> ثم اختر{' '}
                <strong className="text-white">تثبيت التطبيق / Install app</strong> أو اضغط أيقونة التثبيت في شريط العنوان.
              </span>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowGuide(false)}
          className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm transition-colors cursor-pointer"
        >
          حسناً
        </button>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`px-3 py-2 rounded-2xl border text-xs font-black flex items-center gap-1.5 transition-all shadow-sm active:scale-95 cursor-pointer ${
          isInstallable
            ? 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white border-emerald-400 shadow-emerald-500/20'
            : isDay
            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
            : 'bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-300 border-emerald-500/30'
        }`}
        title="تثبيت اللعبة كتطبيق يعمل بدون إنترنت"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline">تثبيت التطبيق</span>
      </button>

      {typeof document !== 'undefined' && modalContent ? createPortal(modalContent, document.body) : null}
    </>
  );
};
