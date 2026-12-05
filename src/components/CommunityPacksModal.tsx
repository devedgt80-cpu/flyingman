import React, { useEffect, useState } from 'react';
import {
  Share2,
  Plus,
  BookOpen,
  User,
  Play,
  X,
  Trash2,
  CheckCircle2,
  Sparkles,
  AlertCircle,
  BrainCircuit,
  Loader2,
  Layers
} from 'lucide-react';
import { QuestionPack, SubjectId, UserProfile } from '../types/game';
import {
  fetchLocalQuestionPacks,
  saveLocalQuestionPack,
  deleteLocalQuestionPack,
} from '../lib/localStore';
import { GRADE_NAMES, SUBJECT_METAS, parseTextQuestions, localizeDigits } from '../data/questionBanks';
import { generateQuestionsWithGemini } from '../lib/gemini';

interface CommunityPacksModalProps {
  isOpen: boolean;
  onClose: () => void;
  userProfile: UserProfile | null;
  onSelectPack: (pack: QuestionPack) => void;
}

export const CommunityPacksModal: React.FC<CommunityPacksModalProps> = ({
  isOpen,
  onClose,
  userProfile,
  onSelectPack,
}) => {
  const [packs, setPacks] = useState<QuestionPack[]>([]);
  const [loading, setLoading] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState<SubjectId>('science');
  const [grade, setGrade] = useState(5);
  const [lesson, setLesson] = useState('');
  const [rawQuestions, setRawQuestions] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // AI Generation State with Multi-Stage tracker
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiStage, setAiStage] = useState(0); // 0: Idle, 1: Analyzing, 2: Gemini Generating, 3: Balancing, 4: Done
  const [aiProgressPct, setAiProgressPct] = useState(0);

  const loadPacks = () => {
    setLoading(true);
    const data = fetchLocalQuestionPacks();
    setPacks(data);
    setLoading(false);
  };

  useEffect(() => {
    if (isOpen) {
      loadPacks();
    }
  }, [isOpen]);

  const handleAiAutoFill = async () => {
    setAiGenerating(true);
    setFormError('');
    setAiStage(1);
    setAiProgressPct(20);

    const t1 = setTimeout(() => {
      setAiStage(2);
      setAiProgressPct(55);
    }, 600);

    const t2 = setTimeout(() => {
      setAiStage(3);
      setAiProgressPct(85);
    }, 1800);

    try {
      const res = await generateQuestionsWithGemini({
        subject,
        grade,
        lesson,
        count: 10,
      });

      clearTimeout(t1);
      clearTimeout(t2);

      if (res.questions.length > 0) {
        setAiStage(4);
        setAiProgressPct(100);
        // Format as pipe-separated text for easy editing
        const lines = res.questions.map(
          (q) => `${q.q} | ${q.options.join(' | ')} | ${q.answer + 1}`
        );
        setRawQuestions(lines.join('\n'));
        if (!title) {
          setTitle(
            lesson
              ? `حزمة: درس ${lesson}`
              : `حزمة: ${SUBJECT_METAS[subject]?.name} - الصف ${GRADE_NAMES[grade - 1]}`
          );
        }
        if (!description) {
          setDescription(
            `حزمة أسئلة تفاعلية مولدة بالذكاء الاصطناعي لمادة ${SUBJECT_METAS[subject]?.name}`
          );
        }
      } else {
        setFormError('تعذر توليد الأسئلة، يرجى المحاولة لاحقاً');
        setAiStage(0);
      }
    } catch (e: any) {
      clearTimeout(t1);
      clearTimeout(t2);
      setFormError(e.message || 'حدث خطأ أثناء التوليد');
      setAiStage(0);
    } finally {
      setAiGenerating(false);
    }
  };

  const handleCreatePack = async () => {
    if (!title.trim()) {
      setFormError('يرجى كتابة عنوان لحزمة الأسئلة');
      return;
    }
    const parsed = parseTextQuestions(rawQuestions);
    if (parsed.list.length === 0) {
      setFormError('يرجى إدخال أسئلة صالحة بالصيغة المحددة (سؤال واحد على الأقل)');
      return;
    }

    setSubmitting(true);
    try {
      saveLocalQuestionPack({
        title: title.trim(),
        description: description.trim() || `حزمة أسئلة في ${SUBJECT_METAS[subject].name}`,
        subject,
        grade,
        lesson: lesson.trim() || undefined,
        questionsCount: parsed.list.length,
        questions: parsed.list,
        creatorId: userProfile?.uid || 'local_hero',
        creatorName: userProfile?.displayName || 'البطل الطائر',
        isPublic: true,
      });

      setShowCreate(false);
      setTitle('');
      setDescription('');
      setLesson('');
      setRawQuestions('');
      setFormError('');
      setAiStage(0);
      loadPacks();
    } catch (e) {
      setFormError('حدث خطأ أثناء حفظ الحزمة محلياً');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (packId: string) => {
    deleteLocalQuestionPack(packId);
    loadPacks();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
              <Share2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black bg-gradient-to-r from-indigo-300 via-purple-300 to-pink-300 bg-clip-text text-transparent">
                مكتبة حزم الأسئلة المحلية 📦
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                تصفح الحزم المحفوظة أو أنشئ حزمك الخاصة لتعمل بالكامل بدون إنترنت
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowCreate(!showCreate)}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-slate-100 font-extrabold text-xs flex items-center gap-1.5 shadow-lg shadow-indigo-500/20 hover:brightness-110 transition-all"
            >
              <Plus className="w-4 h-4" />
              {showCreate ? 'تصفح الحزم' : 'إنشاء حزمة بالذكاء الاصطناعي'}
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {showCreate ? (
            /* Create Form */
            <div className="space-y-4 max-w-xl mx-auto">
              <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-900/40 via-slate-900 to-indigo-900/40 border border-purple-500/40 text-purple-200 text-xs space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <BrainCircuit className="w-5 h-5 text-purple-400 shrink-0" />
                    <span>املأ الصف والمادة واسم الدرس ثم اضغط زر التوليد الآلي بـ Google Gemini!</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAiAutoFill}
                    disabled={aiGenerating}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-white font-black text-xs shrink-0 flex items-center gap-1.5 shadow-md hover:brightness-110 disabled:opacity-50 transition-all"
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${aiGenerating ? 'animate-spin' : ''}`} />
                    <span>{aiGenerating ? 'جاري التوليد...' : '✨ توليد بالذكاء الاصطناعي'}</span>
                  </button>
                </div>

                {/* AI Stage Tracker */}
                {aiStage > 0 && (
                  <div className="p-3 rounded-xl bg-slate-950/80 border border-purple-500/40 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="flex items-center gap-1.5 text-purple-300">
                        {aiGenerating ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-400" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        <span>
                          {aiStage === 1 && 'المرحلة 1: تحليل الدرس والصف الدراسي...'}
                          {aiStage === 2 && 'المرحلة 2: صياغة الأسئلة بواسطة Google Gemini...'}
                          {aiStage === 3 && 'المرحلة 3: تدقيق الخيارات الأربعة والإجابات النموذجية...'}
                          {aiStage === 4 && 'المرحلة 4: اكتمل التوليد بنجاح وملء النموذج!'}
                        </span>
                      </span>
                      <span className="text-purple-400 font-extrabold">{aiProgressPct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-purple-500 to-emerald-400 transition-all duration-300"
                        style={{ width: `${aiProgressPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {formError && (
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">المادة</label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value as SubjectId)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700 text-sm focus:outline-none focus:border-indigo-500 font-bold"
                  >
                    {Object.values(SUBJECT_METAS).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.icon} {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">الصف</label>
                  <select
                    value={grade}
                    onChange={(e) => setGrade(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700 text-sm focus:outline-none focus:border-indigo-500 font-bold"
                  >
                    {GRADE_NAMES.map((name, idx) => (
                      <option key={idx + 1} value={idx + 1}>
                        الصف {name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">اسم الدرس المحدد</label>
                <input
                  type="text"
                  value={lesson}
                  onChange={(e) => setLesson(e.target.value)}
                  placeholder="مثال: التكاثر في النباتات، الجملة الاسمية، القوة والحركة..."
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">عنوان الحزمة *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: مراجعة شاملة لدرس الجهاز الهضمي"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  الأسئلة (سطر لكل سؤال: السؤال | خيار1 | خيار2 | خيار3 | خيار4 | رقم الإجابة الصحيحة 1-4)
                </label>
                <textarea
                  rows={6}
                  value={rawQuestions}
                  onChange={(e) => setRawQuestions(e.target.value)}
                  placeholder={`ما هو أكبر كوكب في المجموعة الشمسية؟ | المشتري | المريخ | زحل | الأرض | 1
كم عدد أضلاع المثلث؟ | 3 | 4 | 5 | 6 | 1`}
                  className="w-full p-3 rounded-xl bg-slate-950/80 border border-slate-700 text-xs font-mono leading-relaxed focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCreatePack}
                  disabled={submitting}
                  className="flex-1 py-3.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 font-black text-sm shadow-lg shadow-indigo-500/20 hover:brightness-110 disabled:opacity-50 transition-all"
                >
                  {submitting ? 'جاري الحفظ محلياً...' : '💾 حفظ الحزمة في المكتبة المحلية'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-5 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-bold"
                >
                  إلغاء
                </button>
              </div>
            </div>
          ) : (
            /* Packs Grid */
            <div>
              {loading ? (
                <div className="py-16 text-center text-slate-400">
                  <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                  <p className="font-semibold text-sm">جاري تحميل حزم الأسئلة المحلية...</p>
                </div>
              ) : packs.length === 0 ? (
                <div className="text-center py-16 text-slate-400">
                  <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-30 text-indigo-400" />
                  <p className="font-bold text-base text-slate-300">لا توجد حزم أسئلة محفوظة بعد</p>
                  <p className="text-xs text-slate-500 mt-1">
                    أنشئ حزمة أسئلة فورية واحفظها على جهازك بضغطة واحدة لتعمل بدون إنترنت!
                  </p>
                  <button
                    onClick={() => setShowCreate(true)}
                    className="mt-4 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 text-slate-100 text-xs font-black shadow-lg"
                  >
                    ✨ إنشاء أول حزمة أسئلة
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {packs.map((pack) => {
                    const meta = SUBJECT_METAS[pack.subject] || SUBJECT_METAS.science;
                    const isOwner = userProfile?.uid && pack.creatorId === userProfile.uid;

                    return (
                      <div
                        key={pack.id}
                        className="p-4 rounded-2xl bg-slate-950/50 border border-slate-800 hover:border-slate-700 flex flex-col justify-between gap-3 transition-all"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className={`px-2.5 py-1 rounded-lg text-[11px] font-black border ${meta.badge}`}>
                              {meta.icon} {meta.name}
                            </span>
                            <span className="text-xs text-slate-400 font-bold">
                              الصف {GRADE_NAMES[pack.grade - 1] || pack.grade}
                            </span>
                          </div>

                          <h3 className="font-black text-base text-slate-100 line-clamp-1">{pack.title}</h3>
                          {pack.lesson && (
                            <div className="text-xs font-bold text-indigo-400 mt-0.5">
                              📕 درس: {pack.lesson}
                            </div>
                          )}
                          <p className="text-xs text-slate-400 mt-1 line-clamp-2">{pack.description}</p>
                        </div>

                        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-slate-500" />
                            <span>{pack.creatorName}</span>
                            <span>•</span>
                            <span className="font-bold text-indigo-300">
                              {localizeDigits(pack.questions?.length || pack.questionsCount || 0)} سؤالاً
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {isOwner && (
                              <button
                                onClick={() => handleDelete(pack.id!)}
                                className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/20 transition-colors"
                                title="حذف الحزمة"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => {
                                onSelectPack(pack);
                                onClose();
                              }}
                              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-black text-xs flex items-center gap-1 shadow-md hover:brightness-110 transition-all"
                            >
                              <Play className="w-3.5 h-3.5 fill-slate-950" />
                              بدء الطيران
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
