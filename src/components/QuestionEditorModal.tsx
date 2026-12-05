import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Trash2,
  Copy,
  CheckCircle2,
  AlertCircle,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Save,
  HelpCircle,
  Edit3,
  ListFilter,
  LayoutGrid,
  Check
} from 'lucide-react';
import { Question } from '../types/game';
import { sound } from '../lib/audio';
import { localizeDigits } from '../data/questionBanks';

interface QuestionEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  questions: Question[];
  title?: string;
  onSave: (updatedQuestions: Question[]) => void;
  isDay?: boolean;
}

export const QuestionEditorModal: React.FC<QuestionEditorModalProps> = ({
  isOpen,
  onClose,
  questions: initialQuestions,
  title = 'تحرير وتعديل الأسئلة',
  onSave,
  isDay = true,
}) => {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [activeTabIdx, setActiveTabIdx] = useState<number>(0);
  const [validationError, setValidationError] = useState<string>('');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [viewMode, setViewMode] = useState<'single' | 'all'>('single');

  // Synchronize questions every time the modal is opened with new props
  useEffect(() => {
    if (isOpen) {
      if (initialQuestions && Array.isArray(initialQuestions) && initialQuestions.length > 0) {
        setQuestions(JSON.parse(JSON.stringify(initialQuestions)));
      } else {
        setQuestions([
          {
            q: 'اكتب نص السؤال الأول هنا...',
            options: ['خيار 1', 'خيار 2', 'خيار 3', 'خيار 4'],
            answer: 0,
            explanation: '',
          },
        ]);
      }
      setActiveTabIdx(0);
      setValidationError('');
      setSaveSuccess(false);
    }
  }, [isOpen, initialQuestions]);

  if (!isOpen) return null;

  const handleUpdateQuestionText = (index: number, newText: string) => {
    setQuestions((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], q: newText };
      return next;
    });
  };

  const handleUpdateOption = (qIndex: number, optIndex: number, newOptionText: string) => {
    setQuestions((prev) => {
      const next = [...prev];
      const newOpts = [...next[qIndex].options];
      newOpts[optIndex] = newOptionText;
      next[qIndex] = { ...next[qIndex], options: newOpts };
      return next;
    });
  };

  const handleSetCorrectAnswer = (qIndex: number, correctIdx: number) => {
    setQuestions((prev) => {
      const next = [...prev];
      next[qIndex] = { ...next[qIndex], answer: correctIdx };
      return next;
    });
    sound.click();
  };

  const handleUpdateExplanation = (qIndex: number, newExplanation: string) => {
    setQuestions((prev) => {
      const next = [...prev];
      next[qIndex] = { ...next[qIndex], explanation: newExplanation };
      return next;
    });
  };

  const handleAddNewQuestion = () => {
    const newQ: Question = {
      q: `سؤال جديد رقم ${questions.length + 1}...`,
      options: ['الخيار الأول (الصحيح)', 'الخيار الثاني', 'الخيار الثالث', 'الخيار الرابع'],
      answer: 0,
      explanation: '',
    };
    setQuestions((prev) => [...prev, newQ]);
    setActiveTabIdx(questions.length);
    sound.gift();
  };

  const handleDuplicateQuestion = (index: number) => {
    const target = questions[index];
    const duplicated: Question = {
      ...JSON.parse(JSON.stringify(target)),
      q: `${target.q} (نسخة معدلة)`,
    };
    setQuestions((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, duplicated);
      return next;
    });
    setActiveTabIdx(index + 1);
    sound.gift();
  };

  const handleDeleteQuestion = (index: number) => {
    if (questions.length <= 1) {
      setValidationError('يجب أن تحتوي الحزمة على سؤال واحد على الأقل.');
      return;
    }
    setQuestions((prev) => prev.filter((_, i) => i !== index));
    if (activeTabIdx >= questions.length - 1) {
      setActiveTabIdx(Math.max(0, questions.length - 2));
    }
    setValidationError('');
    sound.hit();
  };

  const handleMoveQuestion = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= questions.length) return;

    setQuestions((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIdx];
      next[targetIdx] = temp;
      return next;
    });
    setActiveTabIdx(targetIdx);
  };

  const handleSaveAll = () => {
    // Validate all questions
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.q.trim()) {
        setValidationError(`السؤال رقم (${i + 1}) لا يحتوي على نص.`);
        setActiveTabIdx(i);
        setViewMode('single');
        return;
      }
      if (q.options.some((opt) => !opt.trim())) {
        setValidationError(`السؤال رقم (${i + 1}) يحتوي على خيارات فارغة. يرجى ملء الخيارات الأربعة.`);
        setActiveTabIdx(i);
        setViewMode('single');
        return;
      }
      if (q.answer < 0 || q.answer > 3) {
        setValidationError(`السؤال رقم (${i + 1}) يجب تحديد إجابته الصحيحة.`);
        setActiveTabIdx(i);
        setViewMode('single');
        return;
      }
    }

    setValidationError('');
    onSave(questions);
    setSaveSuccess(true);
    sound.gift();

    setTimeout(() => {
      setSaveSuccess(false);
      onClose();
    }, 500);
  };

  const activeQuestion = questions[activeTabIdx] || questions[0];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-in fade-in duration-150">
      <div
        className={`w-full max-w-4xl max-h-[94vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden transition-all ${
          isDay
            ? 'bg-white text-slate-800 border-sky-200 shadow-sky-500/10'
            : 'bg-slate-900 text-slate-100 border-slate-800'
        }`}
      >
        {/* Header */}
        <div
          className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 shrink-0 ${
            isDay ? 'bg-sky-50/80 border-sky-100' : 'bg-slate-950/70 border-slate-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white shadow-md">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-purple-950 dark:text-purple-100">{title}</h3>
              <p className={`text-xs ${isDay ? 'text-slate-600 font-medium' : 'text-slate-400'}`}>
                العدد الإجمالي: <span className="font-extrabold text-purple-600 dark:text-purple-300">{questions.length} أسئلة</span> — انقر على أي سؤال أو خيار للتعديل الفوري
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Toggle */}
            <div className={`flex items-center p-1 rounded-xl border ${isDay ? 'bg-white border-slate-200' : 'bg-slate-800 border-slate-700'}`}>
              <button
                type="button"
                onClick={() => setViewMode('single')}
                className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 transition-all ${
                  viewMode === 'single'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>سؤال بسؤال</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 transition-all ${
                  viewMode === 'all'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <ListFilter className="w-3.5 h-3.5" />
                <span>عرض الكل</span>
              </button>
            </div>

            <button
              onClick={handleAddNewQuestion}
              className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black flex items-center gap-1 shadow-md transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة سؤال</span>
            </button>

            <button
              onClick={onClose}
              className={`p-2 rounded-xl border transition-all ${
                isDay ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-500' : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Validation error notice */}
        {validationError && (
          <div className="mx-5 mt-3 p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2 animate-bounce">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Question Selector Tabs Carousel (when in Single View Mode) */}
        {viewMode === 'single' && (
          <div
            className={`px-4 py-2 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 ${
              isDay ? 'bg-slate-50/90 border-slate-100' : 'bg-slate-950/40 border-slate-800'
            }`}
          >
            {questions.map((q, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setActiveTabIdx(idx);
                  setValidationError('');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 flex items-center gap-1.5 ${
                  activeTabIdx === idx
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-500/30 scale-105'
                    : isDay
                    ? 'bg-white hover:bg-slate-200 border border-slate-200 text-slate-600'
                    : 'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300'
                }`}
              >
                <span>سؤال {idx + 1}</span>
                <span className={`w-2 h-2 rounded-full ${q.q.trim() ? 'bg-emerald-400' : 'bg-rose-400'}`} />
              </button>
            ))}

            <button
              onClick={handleAddNewQuestion}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border border-dashed transition-all shrink-0 flex items-center gap-1 ${
                isDay ? 'border-purple-300 text-purple-700 hover:bg-purple-50' : 'border-purple-500/50 text-purple-300 hover:bg-purple-950/40'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>جديد</span>
            </button>
          </div>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* VIEW MODE 1: SINGLE QUESTION DETAILED EDITOR */}
          {viewMode === 'single' && activeQuestion && (
            <div className="space-y-5 animate-in fade-in">
              {/* Question Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-purple-500/10 border border-purple-500/20">
                <span className="text-xs font-black text-purple-900 dark:text-purple-200">
                  ✏️ تحرير السؤال ({activeTabIdx + 1}) من إجمالي ({questions.length} أسئلة):
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleMoveQuestion(activeTabIdx, 'up')}
                    disabled={activeTabIdx === 0}
                    className={`p-1.5 rounded-lg border text-xs disabled:opacity-30 ${
                      isDay ? 'bg-white hover:bg-slate-100 border-slate-200' : 'bg-slate-800 hover:bg-slate-700 border-slate-700'
                    }`}
                    title="تحريك لأعلى"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleMoveQuestion(activeTabIdx, 'down')}
                    disabled={activeTabIdx === questions.length - 1}
                    className={`p-1.5 rounded-lg border text-xs disabled:opacity-30 ${
                      isDay ? 'bg-white hover:bg-slate-100 border-slate-200' : 'bg-slate-800 hover:bg-slate-700 border-slate-700'
                    }`}
                    title="تحريك لأسفل"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDuplicateQuestion(activeTabIdx)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 ${
                      isDay ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                    }`}
                    title="تكرار السؤال"
                  >
                    <Copy className="w-3.5 h-3.5 text-indigo-500" />
                    <span>تكرار</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteQuestion(activeTabIdx)}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 border border-rose-500/30 text-xs font-bold flex items-center gap-1 transition-all"
                    title="حذف هذا السؤال"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              </div>

              {/* Question Text Input */}
              <div className="space-y-1.5">
                <label className={`text-xs font-bold block ${isDay ? 'text-slate-700' : 'text-slate-300'}`}>
                  ❓ نص السؤال:
                </label>
                <textarea
                  rows={2}
                  value={activeQuestion.q}
                  onChange={(e) => handleUpdateQuestionText(activeTabIdx, e.target.value)}
                  placeholder="اكتب أو عدّل نص السؤال هنا..."
                  className={`w-full p-3.5 rounded-2xl border text-sm font-bold focus:outline-none focus:border-purple-500 leading-relaxed ${
                    isDay ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-slate-950/80 border-slate-700 text-slate-100'
                  }`}
                />
              </div>

              {/* 4 Options Grid with Correct Answer Setter */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className={`text-xs font-bold ${isDay ? 'text-slate-700' : 'text-slate-300'}`}>
                    🎯 الخيارات الأربعة (اضغط على زر "اجعلها الصحيحة" لتحديد الإجابة الصحيحة):
                  </label>
                  <span className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400">
                    الإجابة الصحيحة المحددة: ({['أ', 'ب', 'ج', 'د'][activeQuestion.answer]})
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {activeQuestion.options.map((opt, oIdx) => {
                    const isCorrect = activeQuestion.answer === oIdx;
                    return (
                      <div
                        key={oIdx}
                        className={`p-3 rounded-2xl border transition-all ${
                          isCorrect
                            ? 'bg-emerald-500/15 border-emerald-400 shadow-md ring-2 ring-emerald-400/50'
                            : isDay
                            ? 'bg-slate-50/80 border-slate-200 hover:border-slate-300'
                            : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className={`text-xs font-black ${isCorrect ? 'text-emerald-800 dark:text-emerald-200' : 'text-slate-500'}`}>
                            الخيار {['أ', 'ب', 'ج', 'د'][oIdx]}:
                          </span>

                          <button
                            type="button"
                            onClick={() => handleSetCorrectAnswer(activeTabIdx, oIdx)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 transition-all ${
                              isCorrect
                                ? 'bg-emerald-600 text-white shadow-sm'
                                : isDay
                                ? 'bg-white hover:bg-emerald-50 border border-slate-200 text-slate-600 hover:text-emerald-700'
                                : 'bg-slate-800 hover:bg-emerald-950/60 border border-slate-700 text-slate-400 hover:text-emerald-300'
                            }`}
                          >
                            {isCorrect ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                                <span>✓ الإجابة الصحيحة</span>
                              </>
                            ) : (
                              <span>اجعلها الصحيحة</span>
                            )}
                          </button>
                        </div>

                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => handleUpdateOption(activeTabIdx, oIdx, e.target.value)}
                          placeholder={`نص الخيار ${['أ', 'ب', 'ج', 'د'][oIdx]}...`}
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold focus:outline-none focus:border-purple-500 ${
                            isCorrect
                              ? 'bg-white dark:bg-slate-900 border-emerald-300 text-slate-900 dark:text-slate-100 font-extrabold'
                              : isDay
                              ? 'bg-white border-slate-200 text-slate-800'
                              : 'bg-slate-900 border-slate-700 text-slate-200'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Explanation / Notes */}
              <div className="space-y-1.5">
                <label className={`text-xs font-bold block ${isDay ? 'text-slate-700' : 'text-slate-300'}`}>
                  💡 الشرح وتوضيح سبب صحة الإجابة (اختياري):
                </label>
                <input
                  type="text"
                  value={activeQuestion.explanation || ''}
                  onChange={(e) => handleUpdateExplanation(activeTabIdx, e.target.value)}
                  placeholder="مثال: ورد في النص أن..."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium focus:outline-none focus:border-purple-500 ${
                    isDay ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950/80 border-slate-700 text-slate-100'
                  }`}
                />
              </div>
            </div>
          )}

          {/* VIEW MODE 2: ALL QUESTIONS LIST VIEW (Scrollable All-In-One Editor) */}
          {viewMode === 'all' && (
            <div className="space-y-6 animate-in fade-in">
              {questions.map((q, qIdx) => (
                <div
                  key={qIdx}
                  className={`p-4 sm:p-5 rounded-2xl border space-y-4 shadow-sm ${
                    isDay ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                    <span className="font-black text-xs text-purple-700 dark:text-purple-300">
                      السؤال رقم ({qIdx + 1}):
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDuplicateQuestion(qIdx)}
                        className="px-2 py-1 rounded-lg border text-xs font-bold flex items-center gap-1 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                        title="تكرار"
                      >
                        <Copy className="w-3 h-3 text-indigo-500" />
                        <span>نسخ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteQuestion(qIdx)}
                        className="px-2 py-1 rounded-lg bg-rose-500/10 text-rose-600 border border-rose-500/30 text-xs font-bold flex items-center gap-1"
                        title="حذف"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>

                  {/* Question Text */}
                  <div>
                    <input
                      type="text"
                      value={q.q}
                      onChange={(e) => handleUpdateQuestionText(qIdx, e.target.value)}
                      placeholder="نص السؤال..."
                      className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold focus:outline-none focus:border-purple-500 ${
                        isDay ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900 border-slate-700 text-slate-100'
                      }`}
                    />
                  </div>

                  {/* Options 2x2 Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oIdx) => {
                      const isCorrect = q.answer === oIdx;
                      return (
                        <div
                          key={oIdx}
                          className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                            isCorrect
                              ? 'bg-emerald-500/15 border-emerald-400 ring-1 ring-emerald-400'
                              : isDay
                              ? 'bg-white border-slate-200'
                              : 'bg-slate-900 border-slate-800'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSetCorrectAnswer(qIdx, oIdx)}
                            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-black transition-all ${
                              isCorrect
                                ? 'bg-emerald-500 text-white shadow-sm'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 hover:bg-emerald-200'
                            }`}
                            title={isCorrect ? 'الإجابة الصحيحة' : 'اجعلها الصحيحة'}
                          >
                            {isCorrect ? '✓' : ['أ', 'ب', 'ج', 'د'][oIdx]}
                          </button>

                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => handleUpdateOption(qIdx, oIdx, e.target.value)}
                            placeholder={`خيار ${['أ', 'ب', 'ج', 'د'][oIdx]}`}
                            className={`w-full bg-transparent text-xs font-bold focus:outline-none ${
                              isCorrect ? 'text-emerald-900 dark:text-emerald-100 font-black' : ''
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Explanation */}
                  <div>
                    <input
                      type="text"
                      value={q.explanation || ''}
                      onChange={(e) => handleUpdateExplanation(qIdx, e.target.value)}
                      placeholder="💡 الشرح وتوثيق الإجابة..."
                      className={`w-full px-3 py-1.5 rounded-lg border text-[11px] focus:outline-none ${
                        isDay ? 'bg-white border-slate-200 text-slate-700' : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    />
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={handleAddNewQuestion}
                className="w-full py-3 rounded-2xl border-2 border-dashed border-purple-400 text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/30 text-xs font-black flex items-center justify-center gap-1.5 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة سؤال إضافي للحزمة</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className={`px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-3 shrink-0 ${
            isDay ? 'bg-slate-50 border-slate-100' : 'bg-slate-950/80 border-slate-800'
          }`}
        >
          <div className="text-xs text-slate-500 font-medium">
            سيتم حفظ جميع التعديلات في ملف الدرس وتطبيقها فوراً في لعبة الطيران الفضائية.
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                isDay ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
              }`}
            >
              إلغاء
            </button>

            <button
              type="button"
              onClick={handleSaveAll}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-pink-600 hover:brightness-110 text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-purple-500/25 active:scale-95 transition-all"
            >
              <Save className="w-4 h-4" />
              <span>{saveSuccess ? '✓ تم الحفظ بنجاح!' : 'حفظ التعديلات واعتماد الأسئلة'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
