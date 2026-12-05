import React, { useState, useEffect } from 'react';
import {
  Rocket,
  Trophy,
  User,
  Share2,
  Sparkles,
  BookOpen,
  FileText,
  Upload,
  Zap,
  Volume2,
  VolumeX,
  Compass,
  Award,
  Check,
  AlertTriangle,
  Bot,
  RefreshCw,
  Save,
  CheckCircle2,
  HelpCircle,
  BrainCircuit,
  Loader2,
  Clock,
  Layers,
  FolderLock,
  Trash2,
  FolderOpen,
  FileCheck,
  Download,
  Sun,
  Moon,
  FileCode,
  Eye,
  FileSearch,
  Edit3,
  Plus
} from 'lucide-react';
import { GameSettings, LessonFile, Question, QuestionPack, SubjectId, UserProfile } from '../types/game';
import {
  GRADE_NAMES,
  SUBJECT_METAS,
  localizeDigits,
  parseTextQuestions,
  generateQuestionPool
} from '../data/questionBanks';
import { HeroAvatar } from './HeroAvatar';
import { sound } from '../lib/audio';
import { generateQuestionsWithGemini } from '../lib/gemini';
import { saveLocalQuestionPack } from '../lib/localStore';
import {
  getSavedLessonFiles,
  saveLessonFile,
  deleteLessonFile,
  updateLessonFileQuestions,
  getLessonFileById
} from '../lib/lessonFiles';
import { extractQuestionsFromTextLocally } from '../lib/textExtractor';
import { QuestionEditorModal } from './QuestionEditorModal';
import { PWAInstallButton } from './PWAInstallButton';

interface SetupScreenProps {
  settings: GameSettings;
  userProfile: UserProfile | null;
  onUpdateSettings: (settings: Partial<GameSettings>) => void;
  onStartGame: () => void;
  onOpenLeaderboard: () => void;
  onOpenProfile: () => void;
  onOpenCommunityPacks: () => void;
}

const SAMPLE_TEXT_FORMAT = `ما عاصمة سلطنة عُمان؟ | مسقط | صلالة | صحار | نزوى | 1
احسب ناتج: 7 × 8 | 56 | 54 | 63 | 48 | 1
الغاز الذي تتنفسه الكائنات الحية للبقاء؟ | الأكسجين | الهيدروجين | النيتروجين | الهيليوم | 1
جمع كلمة (شجرة) في العربية؟ | أشجار | شجيرات | شجرة واحدة | مشجر | 1
What is the opposite of "Hot"? | Cold | Warm | Heat | Fire | 1`;

const SAMPLE_DOC_TEXT = `المجموعة الشمسية هي النظام الكوكبي الذي يتكون من الشمس وجميع ما يدور حولها من أجرام سماوية، بما في ذلك كوكب الأرض والكواكب الأخرى. تقع الشمس في مركز المجموعة وتشكل أكثر من 99.8% من كتلة النظام الكلي، وتمد الكواكب بالضوء والحرارة الضروريين للحياة.

تضم المجموعة الشمسية ثمانية كواكب رئيسية تنقسم إلى مجموعتين:
1. الكواكب الصخرية الداخلية: وهي عطارد، الزهرة، الأرض، والمريخ، وتتميز بأسطحها الصلبة وقربها النسبي من الشمس.
2. الكواكب الغازية والجليدية العملاقة: وهي المشتري، زحل، أورانوس، ونبتون.

يُعد كوكب المشتري أضخم كواكب المجموعة الشمسية على الإطلاق، بينما يُعتبر كوكب عطارد الأقرب إلى الشمس والأصغر حجماً. تدور الكواكب حول الشمس في مدارات إهليلجية (بيضاوية) بفعل قوة الجاذبية، وتستغرق الأرض سنة كاملة (365.25 يوماً) لإتمام دورة واحدة حول الشمس، بينما تدور حول محورها كل 24 ساعة مسببة ظاهرة تعاقب الليل والنهار.`;

export const SetupScreen: React.FC<SetupScreenProps> = ({
  settings,
  userProfile,
  onUpdateSettings,
  onStartGame,
  onOpenLeaderboard,
  onOpenProfile,
  onOpenCommunityPacks,
}) => {
  const isDay = settings.theme !== 'night'; // Day mode is default!

  const [pasteText, setPasteText] = useState('');
  const [pasteStatus, setPasteStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [fileName, setFileName] = useState('');
  const [muted, setMuted] = useState(sound.muted);
  const [errorMessage, setErrorMessage] = useState('');

  // AI Topic Generation States
  const [aiCount, setAiCount] = useState(10);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiStep, setAiStep] = useState(0); // 0: Idle, 1: Analyzing, 2: Prompting Gemini, 3: Balancing Choices, 4: Complete
  const [aiProgressPct, setAiProgressPct] = useState(0);
  const [aiGeneratedList, setAiGeneratedList] = useState<Question[]>([]);
  const [aiSourceTag, setAiSourceTag] = useState('');
  const [aiSavedSuccess, setAiSavedSuccess] = useState(false);

  // AI Document/Text Inference States (قراءة النص واستنتاج الأسئلة)
  const [docText, setDocText] = useState('');
  const [docAiCount, setDocAiCount] = useState(10);
  const [docAiGenerating, setDocAiGenerating] = useState(false);
  const [docAiStep, setDocAiStep] = useState(0);
  const [docAiProgressPct, setDocAiProgressPct] = useState(0);
  const [docUploadedName, setDocUploadedName] = useState('');

  // Manual Question Editor Modal States
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editorTitle, setEditorTitle] = useState('تحرير وتعديل الأسئلة');
  const [questionsToEdit, setQuestionsToEdit] = useState<Question[]>([]);
  const [editingFileId, setEditingFileId] = useState<string | null>(null);
  const [editSuccessToast, setEditSuccessToast] = useState('');

  // Full-Screen Pre-Flight Generation Overlay
  const [isPreFlightGenerating, setIsPreFlightGenerating] = useState(false);

  // Lesson Files Archive Library
  const [savedLessonFiles, setSavedLessonFiles] = useState<LessonFile[]>([]);

  const refreshLessonFiles = () => {
    setSavedLessonFiles(getSavedLessonFiles());
  };

  useEffect(() => {
    refreshLessonFiles();
  }, []);

  const currentMeta = SUBJECT_METAS[settings.subject] || SUBJECT_METAS.math;

  const handleMuteToggle = () => {
    const next = !muted;
    setMuted(next);
    sound.setMuted(next);
  };

  // Open Question Editor for currently active or generated questions
  const handleOpenEditor = (questions?: Question[], title?: string, fileId?: string | null) => {
    let list: Question[] = [];
    if (questions && Array.isArray(questions) && questions.length > 0) {
      list = questions;
    } else if (settings.customQuestions && settings.customQuestions.length > 0) {
      list = settings.customQuestions;
    } else if (aiGeneratedList.length > 0) {
      list = aiGeneratedList;
    } else if (settings.sourceTab === 'docAi' && docText.trim()) {
      list = extractQuestionsFromTextLocally(docText, docAiCount);
    } else if (settings.sourceTab === 'paste' && pasteText.trim()) {
      const parsed = parseTextQuestions(pasteText);
      if (parsed.list.length > 0) list = parsed.list;
    }

    if (list.length === 0) {
      // Default: generate standard curriculum questions so the user can start editing immediately!
      list = generateQuestionPool(settings.subject, settings.grade, settings.lesson, 10);
    }

    setQuestionsToEdit(list);
    setEditorTitle(title || `تحرير وتعديل أسئلة: ${settings.lesson || currentMeta.name}`);
    setEditingFileId(fileId || settings.activeLessonFileId || null);
    setIsEditorOpen(true);
    sound.click();
  };

  // Open Editor to create a brand new custom package from scratch
  const handleCreateNewCustomPack = () => {
    const freshQuestions: Question[] = [
      {
        q: 'اكتب نص السؤال الأول هنا...',
        options: ['الخيار الأول (الصحيح)', 'الخيار الثاني', 'الخيار الثالث', 'الخيار الرابع'],
        answer: 0,
        explanation: 'اكتب توضيحاً لسبب صحة الإجابة...',
      },
      {
        q: 'اكتب نص السؤال الثاني هنا...',
        options: ['الخيار الأول', 'الخيار الثاني (الصحيح)', 'الخيار الثالث', 'الخيار الرابع'],
        answer: 1,
        explanation: '',
      },
    ];

    setQuestionsToEdit(freshQuestions);
    setEditorTitle('إنشاء وتأليف حزمة أسئلة جديدة من الصفر ✍️');
    setEditingFileId(null);
    setIsEditorOpen(true);
    sound.gift();
  };

  // Save edits back into settings & local storage
  const handleSaveEditedQuestions = (updatedQuestions: Question[]) => {
    onUpdateSettings({ customQuestions: updatedQuestions });
    setAiGeneratedList(updatedQuestions);

    const targetFileId = editingFileId || settings.activeLessonFileId;
    if (targetFileId) {
      updateLessonFileQuestions(targetFileId, updatedQuestions);
      refreshLessonFiles();
    } else {
      // Auto save as new lesson file
      const saved = saveLessonFile({
        lessonName: settings.lesson || 'حزمة مخصصة معدلة',
        subject: settings.subject,
        grade: settings.grade,
        questions: updatedQuestions,
        source: 'smart',
      });
      refreshLessonFiles();
      onUpdateSettings({ activeLessonFileId: saved.id });
    }

    setEditSuccessToast(`✅ تم حفظ وتحديث ${localizeDigits(updatedQuestions.length, settings.digits)} سؤالاً بنجاح!`);
    setTimeout(() => setEditSuccessToast(''), 4500);
  };

  const handleCheckPaste = () => {
    const res = parseTextQuestions(pasteText);
    if (res.list.length > 0) {
      const saved = saveLessonFile({
        lessonName: settings.lesson || 'أسئلة مخصصة',
        subject: settings.subject,
        grade: settings.grade,
        questions: res.list,
        source: 'paste',
      });
      refreshLessonFiles();

      setPasteStatus({
        ok: true,
        msg: `✅ تم حفظ ملف الدرس والتعرف على ${localizeDigits(res.list.length, settings.digits)} سؤالاً بنجاح!`,
      });
      onUpdateSettings({ customQuestions: res.list, activeLessonFileId: saved.id });
      setErrorMessage('');
    } else {
      setPasteStatus({
        ok: false,
        msg: `❌ لم يتم العثور على أسئلة صالحة: ${res.errors[0] || 'تحقق من الصيغة'}`,
      });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = String(event.target?.result || '');
      const res = parseTextQuestions(content);
      if (res.list.length > 0) {
        const saved = saveLessonFile({
          title: `ملف: ${file.name.replace(/\.[^/.]+$/, '')}`,
          lessonName: settings.lesson || file.name,
          subject: settings.subject,
          grade: settings.grade,
          questions: res.list,
          source: 'file',
        });
        refreshLessonFiles();

        setPasteStatus({
          ok: true,
          msg: `✅ «${file.name}»: تم حفظ ملف الدرس وتحميل ${localizeDigits(res.list.length, settings.digits)} سؤالاً!`,
        });
        onUpdateSettings({ customQuestions: res.list, activeLessonFileId: saved.id });
        setErrorMessage('');
      } else {
        setPasteStatus({
          ok: false,
          msg: `❌ «${file.name}»: تعذر استخراج الأسئلة. ${res.errors[0] || ''}`,
        });
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  // Upload document / text file for AI text reading
  const handleDocFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocUploadedName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = String(event.target?.result || '');
      setDocText(content);
      setErrorMessage('');
    };
    reader.readAsText(file, 'utf-8');
  };

  // AI Extraction from Text / Document
  const handleExtractQuestionsFromDoc = async () => {
    if (!docText.trim()) {
      setErrorMessage('يرجى لصق نص الدرس أو رفع مستند أولاً ليقوم الذكاء الاصطناعي بقراءته.');
      return;
    }

    setDocAiGenerating(true);
    setErrorMessage('');
    setDocAiStep(1);
    setDocAiProgressPct(20);

    const t1 = setTimeout(() => {
      setDocAiStep(2);
      setDocAiProgressPct(55);
    }, 700);

    const t2 = setTimeout(() => {
      setDocAiStep(3);
      setDocAiProgressPct(85);
    }, 1900);

    try {
      const res = await generateQuestionsWithGemini({
        subject: settings.subject,
        grade: settings.grade,
        lesson: settings.lesson || docUploadedName || 'استنتاج من نص',
        count: docAiCount,
        rawText: docText,
      });

      clearTimeout(t1);
      clearTimeout(t2);

      if (res.questions.length > 0) {
        setDocAiStep(4);
        setDocAiProgressPct(100);
        setAiGeneratedList(res.questions);
        setAiSourceTag('Google Gemini - استنتاج من النص');

        // Save isolated lesson file
        const saved = saveLessonFile({
          title: docUploadedName ? `ملف مستنتج من: ${docUploadedName}` : `ملف استنتاج نصي (${settings.lesson || currentMeta.name})`,
          lessonName: settings.lesson || docUploadedName || 'نص مستنتج بالذكاء الاصطناعي',
          subject: settings.subject,
          grade: settings.grade,
          questions: res.questions,
          source: 'ai',
        });
        refreshLessonFiles();

        onUpdateSettings({
          customQuestions: res.questions,
          activeLessonFileId: saved.id,
        });
        sound.gift();
      } else {
        setErrorMessage('تعذر استنتاج الأسئلة من النص، يرجى المحاولة بنص أوضح.');
        setDocAiStep(0);
      }
    } catch (e: any) {
      clearTimeout(t1);
      clearTimeout(t2);
      setErrorMessage(e.message || 'حدث خطأ أثناء قراءة النص واستنتاج الأسئلة');
      setDocAiStep(0);
    } finally {
      setDocAiGenerating(false);
    }
  };

  // Reusable AI Generation Workflow (Can auto-launch on completion)
  const executeAiGeneration = async (autoLaunch = false): Promise<boolean> => {
    setAiGenerating(true);
    setErrorMessage('');
    setAiSavedSuccess(false);
    setAiStep(1);
    setAiProgressPct(20);

    if (autoLaunch) {
      setIsPreFlightGenerating(true);
    }

    const t1 = setTimeout(() => {
      setAiStep(2);
      setAiProgressPct(55);
    }, 600);

    const t2 = setTimeout(() => {
      setAiStep(3);
      setAiProgressPct(85);
    }, 1800);

    try {
      const res = await generateQuestionsWithGemini({
        subject: settings.subject,
        grade: settings.grade,
        lesson: settings.lesson,
        count: aiCount,
        rawText: settings.sourceTab === 'docAi' && docText.trim() ? docText : undefined,
      });

      clearTimeout(t1);
      clearTimeout(t2);

      if (res.questions.length > 0) {
        setAiStep(4);
        setAiProgressPct(100);
        setAiGeneratedList(res.questions);
        setAiSourceTag(res.source);

        // Save into isolated dedicated lesson file
        const savedFile = saveLessonFile({
          lessonName: settings.lesson || currentMeta.name,
          subject: settings.subject,
          grade: settings.grade,
          questions: res.questions,
          source: 'ai',
        });
        refreshLessonFiles();

        onUpdateSettings({
          customQuestions: res.questions,
          activeLessonFileId: savedFile.id,
        });

        if (autoLaunch) {
          setTimeout(() => {
            setIsPreFlightGenerating(false);
            setAiGenerating(false);
            onStartGame();
          }, 800);
        } else {
          setAiGenerating(false);
        }

        return true;
      } else {
        setErrorMessage('تعذر توليد الأسئلة، يرجى المحاولة مرة أخرى.');
        setAiStep(0);
        setIsPreFlightGenerating(false);
        setAiGenerating(false);
        return false;
      }
    } catch (e: any) {
      clearTimeout(t1);
      clearTimeout(t2);
      setErrorMessage(e.message || 'حدث خطأ أثناء توليد الأسئلة');
      setAiStep(0);
      setIsPreFlightGenerating(false);
      setAiGenerating(false);
      return false;
    }
  };

  const handleGenerateWithAI = () => {
    executeAiGeneration(false);
  };

  const handleSelectLessonFile = (file: LessonFile) => {
    onUpdateSettings({
      subject: file.subject,
      grade: file.grade,
      lesson: file.lessonName,
      customQuestions: file.questions,
      activeLessonFileId: file.id,
      selectedPack: null,
      sourceTab: 'lessons',
    });
    sound.gift();
  };

  const handleDeleteFile = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteLessonFile(id);
    refreshLessonFiles();
    if (settings.activeLessonFileId === id) {
      onUpdateSettings({ activeLessonFileId: undefined, customQuestions: undefined });
    }
  };

  const handleDownloadFile = (file: LessonFile, e: React.MouseEvent) => {
    e.stopPropagation();
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(file, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `${file.title}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleSaveAIPackToCloud = () => {
    if (aiGeneratedList.length === 0) return;
    try {
      saveLocalQuestionPack({
        title: settings.lesson
          ? `حزمة: درس ${settings.lesson}`
          : `حزمة: ${currentMeta.name} - الصف ${GRADE_NAMES[settings.grade - 1]}`,
        description: `حزمة أسئلة تفاعلية لمادة ${currentMeta.name} للصف ${GRADE_NAMES[settings.grade - 1]}`,
        subject: settings.subject,
        grade: settings.grade,
        lesson: settings.lesson || undefined,
        questionsCount: aiGeneratedList.length,
        questions: aiGeneratedList,
        creatorId: userProfile?.uid || 'local_hero',
        creatorName: userProfile?.displayName || 'البطل الطائر',
        isPublic: true,
      });
      setAiSavedSuccess(true);
      setTimeout(() => setAiSavedSuccess(false), 4000);
    } catch (e) {
      setErrorMessage('فشل حفظ الحزمة محلياً');
    }
  };

  // Pre-Flight Launch Execution: Auto-generates questions prior to game start
  const handleLaunch = async () => {
    // 1. If on custom paste or upload tab
    if (settings.sourceTab === 'paste' || settings.sourceTab === 'file') {
      if (!settings.customQuestions || settings.customQuestions.length === 0) {
        setErrorMessage('يرجى التأكد من إدخال أو فحص أسئلة صالحة أولاً.');
        return;
      }
      setErrorMessage('');
      onStartGame();
      return;
    }

    // 2. If on docAi tab:
    if (settings.sourceTab === 'docAi') {
      if (!settings.customQuestions || settings.customQuestions.length === 0) {
        if (!docText.trim()) {
          setErrorMessage('يرجى لصق نص أو رفع مستند ليقوم الذكاء الاصطناعي باستنتاج الأسئلة منه.');
          return;
        }
        await handleExtractQuestionsFromDoc();
        return;
      }
    }

    // 3. If on saved lessons or community pack tab with existing questions:
    if ((settings.sourceTab === 'lessons' || settings.selectedPack) && settings.customQuestions && settings.customQuestions.length > 0) {
      setErrorMessage('');
      onStartGame();
      return;
    }

    // 4. If questions have already been generated for this exact current session:
    if (settings.customQuestions && settings.customQuestions.length > 0 && aiGeneratedList.length > 0) {
      setErrorMessage('');
      onStartGame();
      return;
    }

    // 5. Default / Smart / AI Flow: Generate questions before starting the flight!
    const success = await executeAiGeneration(true);
    if (!success) {
      // If AI fails for any reason, fallback to robust smart generator so player is never blocked
      const fallbackQuestions = generateQuestionPool(settings.subject, settings.grade, settings.lesson, 20);
      onUpdateSettings({ customQuestions: fallbackQuestions });
      onStartGame();
    }
  };

  return (
    <div
      className={`w-full min-h-screen transition-colors duration-500 p-4 sm:p-6 pb-32 ${
        isDay
          ? 'bg-gradient-to-br from-sky-50 via-blue-50/60 to-indigo-100/70 text-slate-800'
          : 'bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black text-slate-100'
      }`}
    >
      {/* Full-Screen Question Editor Modal */}
      <QuestionEditorModal
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        questions={questionsToEdit}
        title={editorTitle}
        onSave={handleSaveEditedQuestions}
        isDay={isDay}
      />

      {/* Full-Screen Pre-Flight Generation Overlay */}
      {isPreFlightGenerating && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-lg flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="max-w-lg w-full bg-slate-900 border border-purple-500/40 rounded-3xl p-6 sm:p-8 text-center space-y-5 shadow-2xl shadow-purple-500/20 text-slate-100">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-purple-500 via-indigo-500 to-pink-500 flex items-center justify-center mx-auto shadow-lg animate-bounce">
              <BrainCircuit className="w-8 h-8 text-white" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xl sm:text-2xl font-black bg-gradient-to-r from-purple-300 via-pink-300 to-amber-300 bg-clip-text text-transparent">
                جاري تجهيز وتوليد أسئلة الدرس 🚀
              </h3>
              <p className="text-xs sm:text-sm text-slate-300">
                {currentMeta.name} — الصف {GRADE_NAMES[settings.grade - 1]}
                {settings.lesson ? ` — درس: «${settings.lesson}»` : ''}
              </p>
            </div>

            {/* Progress Track */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-black text-purple-300">
                <span>
                  {aiStep === 1 && 'المرحلة 1/4: تحليل موضوع الدرس والمنهاج...'}
                  {aiStep === 2 && 'المرحلة 2/4: استدعاء Google Gemini وصياغة الأسئلة...'}
                  {aiStep === 3 && 'المرحلة 3/4: تدقيق الخيارات الأربعة والإجابات النموذجية...'}
                  {aiStep === 4 && 'المرحلة 4/4: اكتمل التوليد! جاري الانطلاق للطيران...'}
                </span>
                <span className="text-purple-400 font-extrabold">{aiProgressPct}%</span>
              </div>

              <div className="h-3 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-purple-500 via-indigo-500 to-emerald-400 transition-all duration-500 shadow-[0_0_15px_#a855f7]"
                  style={{ width: `${aiProgressPct}%` }}
                />
              </div>
            </div>

            {/* Checklist */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-right text-[11px] font-bold">
              <div className={`p-2 rounded-xl border ${aiStep >= 1 ? 'bg-purple-500/15 border-purple-500/40 text-purple-200' : 'bg-slate-950/40 border-slate-800 text-slate-500'}`}>
                <span>{aiStep > 1 ? '✅' : '⏳'} 1. تحليل الدرس المحدد</span>
              </div>
              <div className={`p-2 rounded-xl border ${aiStep >= 2 ? 'bg-purple-500/15 border-purple-500/40 text-purple-200' : 'bg-slate-950/40 border-slate-800 text-slate-500'}`}>
                <span>{aiStep > 2 ? '✅' : aiStep === 2 ? '🔄' : '⚪'} 2. توليد الذكاء الاصطناعي</span>
              </div>
              <div className={`p-2 rounded-xl border ${aiStep >= 3 ? 'bg-purple-500/15 border-purple-500/40 text-purple-200' : 'bg-slate-950/40 border-slate-800 text-slate-500'}`}>
                <span>{aiStep > 3 ? '✅' : aiStep === 3 ? '🔄' : '⚪'} 3. تدقيق الإجابات والخيارات</span>
              </div>
              <div className={`p-2 rounded-xl border ${aiStep >= 4 ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-slate-950/40 border-slate-800 text-slate-500'}`}>
                <span>{aiStep >= 4 ? '🎉' : '⚪'} 4. الجاهزية وبدء الطيران</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Navbar with Day/Night Switcher */}
        <div
          className={`flex items-center justify-between p-4 rounded-3xl border backdrop-blur-xl shadow-xl transition-all ${
            isDay ? 'bg-white/80 border-sky-200/80 shadow-sky-500/5' : 'bg-slate-900/60 border-slate-800'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-500 shadow-md">
              <Rocket className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 bg-clip-text text-transparent">
                مغامرة البطل الطائر 🦸
              </h1>
              <p className={`text-[11px] sm:text-xs ${isDay ? 'text-slate-500 font-medium' : 'text-slate-400'}`}>
                توليد واستنتاج وتحرير الأسئلة بالذكاء الاصطناعي
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Theme Toggle Button (Day / Night) */}
            <button
              onClick={() => onUpdateSettings({ theme: isDay ? 'night' : 'day' })}
              className={`p-2 sm:px-3 sm:py-2 rounded-2xl border text-xs font-black flex items-center gap-1.5 transition-all shadow-sm active:scale-95 ${
                isDay
                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-indigo-950/80 hover:bg-indigo-900 text-indigo-300 border-indigo-500/30'
              }`}
              title={isDay ? 'التحويل للوضع الليلي' : 'التحويل للوضع النهاري'}
            >
              {isDay ? (
                <>
                  <Sun className="w-4 h-4 text-amber-500 fill-amber-400" />
                  <span className="hidden sm:inline">الوضع النهاري ☀️</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-indigo-300 fill-indigo-400/20" />
                  <span className="hidden sm:inline">الوضع الليلي 🌙</span>
                </>
              )}
            </button>

            <button
              onClick={handleMuteToggle}
              className={`p-2.5 rounded-2xl border transition-all ${
                isDay ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700/60'
              }`}
              title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-500" />}
            </button>

            <PWAInstallButton isDay={isDay} />

            <button
              onClick={onOpenCommunityPacks}
              className={`px-3 py-2 rounded-2xl border text-xs font-black flex items-center gap-1.5 transition-all ${
                isDay ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200' : 'bg-slate-800 hover:bg-slate-700 text-indigo-300 border-indigo-500/30'
              }`}
            >
              <Share2 className="w-4 h-4 text-indigo-500" />
              <span className="hidden sm:inline">حزم الأسئلة</span>
            </button>

            <button
              onClick={onOpenLeaderboard}
              className={`px-3 py-2 rounded-2xl border text-xs font-black flex items-center gap-1.5 transition-all ${
                isDay ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200' : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-amber-500/30'
              }`}
            >
              <Trophy className="w-4 h-4 text-amber-500" />
              <span className="hidden sm:inline">المتصدرون</span>
            </button>

            <button
              onClick={onOpenProfile}
              className={`p-1.5 rounded-2xl border flex items-center gap-2 pr-2.5 transition-all ${
                isDay ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800' : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
              }`}
            >
              <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-700 overflow-hidden flex items-center justify-center">
                {userProfile?.photoURL ? (
                  <img src={userProfile.photoURL} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <HeroAvatar skinId={userProfile?.heroSkin || 'classic'} size={32} />
                )}
              </div>
              <span className="text-xs font-black hidden md:inline">
                {userProfile?.displayName?.split(' ')[0] || 'الملف'}
              </span>
            </button>
          </div>
        </div>

        {/* Hero & Mission Banner */}
        <div
          className={`relative overflow-hidden rounded-3xl border p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl transition-all ${
            isDay
              ? 'bg-gradient-to-r from-sky-500/15 via-blue-500/10 to-indigo-500/15 border-sky-200 text-slate-800'
              : 'bg-gradient-to-r from-blue-900/40 via-indigo-950/60 to-purple-900/40 border-slate-800 text-slate-100'
          }`}
        >
          <div className="absolute top-0 right-0 -mr-20 -mt-20 w-64 h-64 bg-cyan-500/15 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-64 h-64 bg-amber-500/15 rounded-full blur-3xl" />

          <div className="space-y-3 text-center md:text-right max-w-xl relative z-10">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-500/20 border border-purple-500/30 text-purple-900 dark:text-purple-300 text-xs font-extrabold">
              <Edit3 className="w-3.5 h-3.5" />
              ميزة التحرير اليدوي للأسئلة والخيارات متاحة دائماً ✍️
            </div>
            <h2 className="text-2xl sm:text-4xl font-black leading-tight">
              أنشئ، استنتج، أو عدّل أسئلتك وخياراتك يدوياً بكل حرية!
            </h2>
            <p className={`text-xs sm:text-sm leading-relaxed ${isDay ? 'text-slate-600 font-medium' : 'text-slate-300'}`}>
              يمكنك في أي وقت مراجعة الأسئلة وتعديل نص السؤال أو الخيارات الأربعة وتحديد الإجابة الصحيحة وإضافة شروحاتك 🎮.
            </p>
          </div>

          <div className="relative shrink-0 flex flex-col items-center">
            <div className="w-36 h-36 relative flex items-center justify-center animate-pulse">
              <HeroAvatar skinId={userProfile?.heroSkin || 'classic'} isBoosting size={140} />
            </div>
            <button
              onClick={onOpenProfile}
              className="mt-2 text-[11px] font-bold text-sky-600 dark:text-cyan-400 hover:underline"
            >
              تغيير مظهر البطل 🎭
            </button>
          </div>
        </div>

        {/* Edit Success Toast */}
        {editSuccessToast && (
          <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/50 text-emerald-800 dark:text-emerald-200 text-xs font-black flex items-center justify-between shadow-lg animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
              <span>{editSuccessToast}</span>
            </div>
            <button
              onClick={() => handleOpenEditor()}
              className="px-3 py-1 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-500"
            >
              إعادة الفتح
            </button>
          </div>
        )}

        {/* Active Dedicated Lesson File Notification */}
        {settings.activeLessonFileId && (
          <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-800 dark:text-emerald-200 shadow-md animate-in fade-in">
            <div className="flex items-center gap-2.5 min-w-0">
              <FolderLock className="w-5 h-5 text-emerald-500 shrink-0" />
              <div className="truncate">
                <span className="font-bold">ملف الدرس النشط: </span>
                <span className="font-black text-emerald-950 dark:text-emerald-100">«{settings.lesson || 'درس معتمد'}»</span>
                <span className="text-slate-500 dark:text-slate-400 mr-2">
                  ({localizeDigits(settings.customQuestions?.length || 0, settings.digits)} سؤالاً)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleOpenEditor(settings.customQuestions, `تعديل ملف درس: ${settings.lesson}`, settings.activeLessonFileId)}
                className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-black flex items-center gap-1.5 shadow-sm transition-all"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>تحرير وتعديل الأسئلة</span>
              </button>

              <button
                onClick={() => onUpdateSettings({ activeLessonFileId: undefined, customQuestions: undefined, sourceTab: 'smart' })}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-800 dark:text-emerald-300 font-bold shrink-0"
              >
                إلغاء التثبيت
              </button>
            </div>
          </div>
        )}

        {/* Selected Community Pack Notification */}
        {settings.selectedPack && (
          <div className="p-4 rounded-2xl bg-indigo-500/15 border border-indigo-500/40 flex items-center justify-between gap-3 text-xs text-indigo-800 dark:text-indigo-200">
            <div className="flex items-center gap-2 min-w-0">
              <Share2 className="w-5 h-5 text-indigo-500 shrink-0" />
              <div className="truncate">
                <span className="font-bold">حزمة المجتمع المحددة: </span>
                <span className="font-black text-indigo-950 dark:text-indigo-100">«{settings.selectedPack.title}»</span>
                <span className="text-slate-500 dark:text-slate-400 mr-2">({settings.selectedPack.questionsCount} سؤالاً)</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleOpenEditor(settings.selectedPack?.questions, `تعديل حزمة: ${settings.selectedPack?.title}`)}
                className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold flex items-center gap-1 shadow-sm"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>تعديل</span>
              </button>
              <button
                onClick={() => onUpdateSettings({ selectedPack: null, sourceTab: 'smart' })}
                className="px-3 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-800 dark:text-indigo-300 font-bold shrink-0"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}

        {/* Settings Card */}
        <div
          className={`p-5 sm:p-6 rounded-3xl border shadow-xl space-y-6 transition-all ${
            isDay ? 'bg-white/85 border-sky-200/80 shadow-sky-500/5' : 'bg-slate-900/80 border-slate-800'
          }`}
        >
          <h3 className="text-lg font-black flex items-center gap-2">
            <Compass className="w-5 h-5 text-amber-500" />
            إعدادات المادة والصف واسم الدرس
          </h3>

          {/* Subject Grid */}
          <div className="space-y-2">
            <label className={`text-xs font-bold block ${isDay ? 'text-slate-600' : 'text-slate-300'}`}>
              📚 المادة / التحدي الثقافي
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {Object.values(SUBJECT_METAS).map((s) => {
                const isSelected = settings.subject === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => {
                      onUpdateSettings({ subject: s.id, selectedPack: null, activeLessonFileId: undefined });
                      setAiGeneratedList([]);
                      setAiStep(0);
                    }}
                    className={`p-3 rounded-2xl border text-right flex items-center gap-2.5 transition-all ${
                      isSelected
                        ? `bg-gradient-to-r ${s.color} text-white font-black shadow-lg shadow-black/20 scale-[1.02] border-white/40`
                        : isDay
                        ? 'bg-slate-50/80 border-slate-200 hover:border-sky-400 text-slate-700 hover:bg-sky-50/50'
                        : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <span className="text-2xl shrink-0">{s.icon}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-black truncate">{s.name}</div>
                      <div
                        className={`text-[10px] truncate ${
                          isSelected ? 'text-white/90 font-semibold' : isDay ? 'text-slate-500' : 'text-slate-400'
                        }`}
                      >
                        {s.category === 'academic' ? 'منهاج دراسي' : 'ثقافة عامة'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grade Selector & Lesson Name */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={`text-xs font-bold block mb-1.5 ${isDay ? 'text-slate-600' : 'text-slate-300'}`}>
                🎓 المستوى الدراسي (الصف)
              </label>
              <select
                value={settings.grade}
                onChange={(e) => {
                  onUpdateSettings({ grade: Number(e.target.value), activeLessonFileId: undefined });
                  setAiGeneratedList([]);
                  setAiStep(0);
                }}
                className={`w-full px-4 py-3 rounded-2xl border text-sm font-bold focus:outline-none focus:border-amber-400 ${
                  isDay ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950/80 border-slate-700 text-slate-100'
                }`}
              >
                {GRADE_NAMES.map((name, idx) => (
                  <option key={idx + 1} value={idx + 1}>
                    الصف {name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={`text-xs font-bold block mb-1.5 ${isDay ? 'text-slate-600' : 'text-slate-300'}`}>
                📕 اسم الدرس المحدد (التركيز الحصري على هذا الموضوع)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={settings.lesson}
                  onChange={(e) => {
                    onUpdateSettings({ lesson: e.target.value, activeLessonFileId: undefined });
                    setAiGeneratedList([]);
                    setAiStep(0);
                  }}
                  placeholder="مثال: الجهاز الهضمي، جدول الضرب، الفاعل، قوانين نيوتن..."
                  className={`w-full px-4 py-3 rounded-2xl border text-sm font-bold focus:outline-none focus:border-amber-400 pr-4 pl-24 ${
                    isDay ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950/80 border-slate-700 text-slate-100'
                  }`}
                />
                {settings.lesson.trim() && (
                  <button
                    type="button"
                    onClick={handleGenerateWithAI}
                    disabled={aiGenerating}
                    className="absolute left-2 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-black flex items-center gap-1 shadow-md transition-all"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>توليد فوراً</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Trip Length & Modifiers */}
          <div className={`grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t ${isDay ? 'border-slate-100' : 'border-slate-800'}`}>
            {/* Trip Length */}
            <div>
              <label className={`text-xs font-bold block mb-1.5 ${isDay ? 'text-slate-600' : 'text-slate-300'}`}>
                🛣️ طول الرحلة
              </label>
              <div className="flex gap-1.5">
                {[
                  { id: 'short', label: 'قصيرة (500م)' },
                  { id: 'medium', label: 'متوسطة (900م)' },
                  { id: 'long', label: 'طويلة (1400م)' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => onUpdateSettings({ trip: t.id as any })}
                    className={`flex-1 py-2 px-1 rounded-xl text-xs font-bold border transition-all ${
                      settings.trip === t.id
                        ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-md font-black'
                        : isDay
                        ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Time Limit */}
            <div>
              <label className={`text-xs font-bold block mb-1.5 ${isDay ? 'text-slate-600' : 'text-slate-300'}`}>
                ⏱️ زمن إجابة السؤال
              </label>
              <div className="flex gap-1.5">
                {[
                  { val: 0, label: '🚫 بدون' },
                  { val: 15, label: '⏱️ 15ث' },
                  { val: 30, label: '⏱️ 30ث' },
                ].map((tm) => (
                  <button
                    key={tm.val}
                    onClick={() => onUpdateSettings({ timeLimit: tm.val })}
                    className={`flex-1 py-2 px-1 rounded-xl text-xs font-bold border transition-all ${
                      settings.timeLimit === tm.val
                        ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-md font-black'
                        : isDay
                        ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {tm.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Lifeline 50% cards */}
            <div>
              <label className={`text-xs font-bold block mb-1.5 ${isDay ? 'text-slate-600' : 'text-slate-300'}`}>
                🎫 بطاقات 50٪ المساعدة
              </label>
              <div className="flex gap-1.5">
                {[1, 2, 3].map((num) => (
                  <button
                    key={num}
                    onClick={() => onUpdateSettings({ fiftyCardsCount: num })}
                    className={`flex-1 py-2 px-1 rounded-xl text-xs font-bold border transition-all ${
                      settings.fiftyCardsCount === num
                        ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-md font-black'
                        : isDay
                        ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    🎫 ×{num}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Question Sources & AI Generator Tabs */}
        <div
          className={`p-5 sm:p-6 rounded-3xl border shadow-xl space-y-4 transition-all ${
            isDay ? 'bg-white/85 border-sky-200/80 shadow-sky-500/5' : 'bg-slate-900/80 border-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-black flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-500" />
              طرق توليد واستنتاج الأسئلة وعزل ملفات الدروس
            </h3>

            <button
              type="button"
              onClick={() => handleOpenEditor()}
              className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black flex items-center gap-1.5 shadow-md transition-all active:scale-95"
            >
              <Edit3 className="w-4 h-4" />
              <span>✏️ محرر الأسئلة اليدوي</span>
            </button>
          </div>

          <div className={`flex gap-2 border-b pb-3 overflow-x-auto no-scrollbar ${isDay ? 'border-slate-100' : 'border-slate-800'}`}>
            {[
              { id: 'docAi', label: '📄 قراءة نص واستنتاج الأسئلة (AI Reader) ⚡' },
              { id: 'ai', label: '✨ توليد ذكي باسم الدرس (Google AI)' },
              { id: 'lessons', label: `📂 مكتبة ملفات الدروس (${savedLessonFiles.length})` },
              { id: 'smart', label: '🤖 التوليد الذكي التلقائي' },
              { id: 'paste', label: '📋 لصق أسئلة بصيغة محددة' },
              { id: 'file', label: '📁 رفع ملف أسئلة جاهزة' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => onUpdateSettings({ sourceTab: tab.id as any })}
                className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold whitespace-nowrap transition-all ${
                  settings.sourceTab === tab.id
                    ? 'bg-gradient-to-r from-purple-600 via-indigo-600 to-pink-600 text-white shadow-lg shadow-purple-500/20 scale-[1.02]'
                    : isDay
                    ? 'bg-slate-100 text-slate-600 hover:text-slate-900'
                    : 'bg-slate-950/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab: Smart AI Document & Text Reader (قراءة النص واستنتاج الأسئلة) */}
          {settings.sourceTab === 'docAi' && (
            <div className="space-y-4 animate-in fade-in">
              <div
                className={`p-4 sm:p-5 rounded-2xl border space-y-4 ${
                  isDay
                    ? 'bg-gradient-to-r from-purple-50 via-indigo-50 to-pink-50 border-purple-200'
                    : 'bg-gradient-to-r from-purple-950/40 via-slate-900 to-indigo-950/40 border-purple-500/30'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <FileSearch className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                    <div>
                      <h4 className="text-sm sm:text-base font-black text-purple-900 dark:text-purple-200">
                        قارئ النصوص والمستندات الذكي (AI Text Reader)
                      </h4>
                      <p className={`text-xs ${isDay ? 'text-slate-600' : 'text-slate-400'}`}>
                        الصق أي مقال أو نص درس أو ارفع مستنداً، وسيقوم الذكاء الاصطناعي بفهمه واستنتاج الأسئلة منه بدقة.
                      </p>
                    </div>
                  </div>

                  {/* Question Count Selector */}
                  <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border ${isDay ? 'bg-white border-purple-200' : 'bg-slate-950/80 border-slate-800'}`}>
                    <span className={`text-xs font-bold ${isDay ? 'text-slate-700' : 'text-slate-300'}`}>عدد الأسئلة:</span>
                    {[5, 10, 15, 20].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setDocAiCount(cnt)}
                        className={`px-2.5 py-0.5 rounded-lg text-xs font-black transition-all ${
                          docAiCount === cnt ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Text Area for Document / Article */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className={`text-xs font-bold ${isDay ? 'text-slate-700' : 'text-slate-300'}`}>
                      📝 الصق النص التعليمي هنا أو ارفع ملفك:
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDocText(SAMPLE_DOC_TEXT);
                          setErrorMessage('');
                        }}
                        className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>تجربة نص نموذجي</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={6}
                    value={docText}
                    onChange={(e) => setDocText(e.target.value)}
                    placeholder="الصق هنا نص المقال، أو فقرة من كتاب مدرسي، أو ملخصاً للدرس، أو تقريراً علمياً..."
                    className={`w-full p-3.5 rounded-2xl border text-xs sm:text-sm font-sans leading-relaxed focus:outline-none focus:border-purple-500 ${
                      isDay ? 'bg-white border-purple-200 text-slate-800 placeholder-slate-400' : 'bg-slate-950/80 border-slate-700 text-slate-100 placeholder-slate-500'
                    }`}
                  />
                </div>

                {/* File Upload Helper */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className={`px-4 py-2.5 rounded-xl border text-xs font-bold cursor-pointer flex items-center gap-2 transition-all ${
                    isDay
                      ? 'bg-white hover:bg-purple-50 text-purple-800 border-purple-200 shadow-sm'
                      : 'bg-slate-800 hover:bg-slate-700 text-purple-300 border-purple-500/40'
                  }`}>
                    <Upload className="w-4 h-4 text-purple-500" />
                    <span>{docUploadedName ? `الملف: ${docUploadedName}` : '📁 رفع ملف مستند (.txt / .md / .csv)'}</span>
                    <input
                      type="file"
                      accept=".txt,.md,.json,.csv"
                      onChange={handleDocFileUpload}
                      className="hidden"
                    />
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExtractQuestionsFromDoc}
                      disabled={docAiGenerating || !docText.trim()}
                      className="px-6 py-3 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-pink-600 hover:brightness-110 font-black text-xs sm:text-sm text-white flex items-center gap-2 shadow-xl shadow-purple-500/25 disabled:opacity-50 transition-all"
                    >
                      <BrainCircuit className={`w-4 h-4 ${docAiGenerating ? 'animate-spin' : ''}`} />
                      <span>{docAiGenerating ? 'جاري قراءة واستنتاج الأسئلة...' : '🧠 اقرأ النص واستنتج الأسئلة بالذكاء الاصطناعي'}</span>
                    </button>
                  </div>
                </div>

                {/* Progress Tracker for Document Inference */}
                {docAiStep > 0 && (
                  <div className={`p-4 rounded-2xl border space-y-3.5 shadow-inner ${isDay ? 'bg-white border-purple-200' : 'bg-slate-950/80 border-purple-500/40'}`}>
                    <div className="flex items-center justify-between text-xs font-black">
                      <span className="flex items-center gap-2 text-purple-700 dark:text-purple-300">
                        {docAiGenerating ? (
                          <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        )}
                        <span>
                          {docAiStep === 1 && 'المرحلة 1/4: قراءة النص واستخراج المفاهيم والأفكار الرئيسية...'}
                          {docAiStep === 2 && 'المرحلة 2/4: استدعاء Google Gemini وصياغة أسئلة استنتاجية...'}
                          {docAiStep === 3 && 'المرحلة 3/4: تدقيق الخيارات الأربعة والشروحات التوضيحية...'}
                          {docAiStep === 4 && 'المرحلة 4/4: اكتمل الاستنتاج بنجاح! تم إنشاء ملف درس مستقل.'}
                        </span>
                      </span>
                      <span className="text-purple-600 font-bold">{docAiProgressPct}%</span>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-900 border border-purple-200 dark:border-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-purple-500 via-indigo-500 to-emerald-400 transition-all duration-500 shadow-[0_0_12px_#a855f7]"
                        style={{ width: `${docAiProgressPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Inferred Questions Preview with Edit Trigger Button */}
              {aiGeneratedList.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black">
                    <span>
                      📋 تم استنتاج ({localizeDigits(aiGeneratedList.length, settings.digits)} سؤالاً) من النص:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenEditor(aiGeneratedList, 'تحرير الأسئلة المستنتجة من النص')}
                      className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold flex items-center gap-1.5 shadow-sm transition-all"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>✏️ تحرير وتعديل الأسئلة المستنتجة</span>
                    </button>
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                    {aiGeneratedList.map((q, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-2xl border text-xs space-y-1.5 ${isDay ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950/60 border-slate-800 text-slate-200'}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-purple-900 dark:text-purple-200">
                            {idx + 1}. {q.q}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOpenEditor(aiGeneratedList, `تعديل السؤال رقم ${idx + 1}`)}
                            className="text-[10px] text-purple-600 hover:underline shrink-0"
                          >
                            تعديل ✏️
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                          {q.options.map((opt, oIdx) => (
                            <div
                              key={oIdx}
                              className={`p-1.5 rounded-lg border ${
                                oIdx === q.answer
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold'
                                  : isDay ? 'bg-white border-slate-200 text-slate-600' : 'bg-slate-900 border-slate-800 text-slate-400'
                              }`}
                            >
                              {['أ', 'ب', 'ج', 'د'][oIdx]}: {opt}
                            </div>
                          ))}
                        </div>
                        {q.explanation && (
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800/60">
                            💡 {q.explanation}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: AI Generation by Topic / Lesson Name */}
          {settings.sourceTab === 'ai' && (
            <div className="space-y-4">
              <div
                className={`p-4 sm:p-5 rounded-2xl border space-y-4 ${
                  isDay
                    ? 'bg-gradient-to-r from-purple-50 via-indigo-50 to-pink-50 border-purple-200'
                    : 'bg-gradient-to-r from-purple-950/40 via-slate-900 to-indigo-950/40 border-purple-500/30'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <BrainCircuit className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                    <div>
                      <h4 className="text-sm sm:text-base font-black text-purple-900 dark:text-purple-200">
                        توليد حزمة أسئلة مخصصة بواسطة Google Gemini ⚡
                      </h4>
                      <p className={`text-xs ${isDay ? 'text-slate-600' : 'text-slate-400'}`}>
                        الذكاء الاصطناعي يركز 100% على: {currentMeta.name} — الصف {GRADE_NAMES[settings.grade - 1]}
                        {settings.lesson ? ` — درس: «${settings.lesson}»` : ' (المنهاج العام)'}
                      </p>
                    </div>
                  </div>

                  {/* Question Count Selector */}
                  <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border ${isDay ? 'bg-white border-purple-200' : 'bg-slate-950/80 border-slate-800'}`}>
                    <span className={`text-xs font-bold ${isDay ? 'text-slate-700' : 'text-slate-300'}`}>العدد:</span>
                    {[5, 10, 15].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setAiCount(cnt)}
                        className={`px-2.5 py-0.5 rounded-lg text-xs font-black transition-all ${
                          aiCount === cnt ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* AI Generation Multi-Stage Progress Indicator */}
                {aiStep > 0 && (
                  <div className={`p-4 rounded-2xl border space-y-3.5 shadow-inner ${isDay ? 'bg-white border-purple-200' : 'bg-slate-950/80 border-purple-500/40'}`}>
                    <div className="flex items-center justify-between text-xs font-black">
                      <span className="flex items-center gap-2 text-purple-700 dark:text-purple-300">
                        {aiGenerating ? (
                          <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        )}
                        <span>
                          {aiStep === 1 && 'المرحلة 1/4: تحليل موضوع الدرس والصف الدراسي...'}
                          {aiStep === 2 && 'المرحلة 2/4: استدعاء Google Gemini وصياغة الأسئلة...'}
                          {aiStep === 3 && 'المرحلة 3/4: بناء الخيارات الأربعة وتدقيق الإجابات النموذجية...'}
                          {aiStep === 4 && 'المرحلة 4/4: اكتمل التوليد بنجاح! تم إنشاء ملف خاص لهذا الدرس.'}
                        </span>
                      </span>
                      <span className="text-purple-600 font-bold">{aiProgressPct}%</span>
                    </div>

                    {/* Progress Bar Track */}
                    <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-900 border border-purple-200 dark:border-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-purple-500 via-indigo-500 to-emerald-400 transition-all duration-500 shadow-[0_0_12px_#a855f7]"
                        style={{ width: `${aiProgressPct}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="pt-1 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleGenerateWithAI}
                    disabled={aiGenerating}
                    className="px-5 py-3 rounded-2xl bg-gradient-to-r from-purple-500 via-indigo-500 to-pink-500 hover:brightness-110 font-black text-xs sm:text-sm text-white flex items-center gap-2 shadow-xl shadow-purple-500/25 disabled:opacity-50 transition-all"
                  >
                    <Sparkles className={`w-4 h-4 ${aiGenerating ? 'animate-spin' : ''}`} />
                    <span>{aiGenerating ? 'جاري تنفيذ مراحل التوليد...' : '✨ توليد أسئلة الدرس الآن'}</span>
                  </button>

                  {aiGeneratedList.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenEditor(aiGeneratedList, `تعديل أسئلة: ${settings.lesson || currentMeta.name}`)}
                        className="px-4 py-3 rounded-2xl bg-purple-700 hover:bg-purple-600 text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-md transition-all"
                      >
                        <Edit3 className="w-4 h-4 text-white" />
                        <span>✏️ تحرير الأسئلة وتعديلها</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSaveAIPackToCloud}
                        className="px-4 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-md transition-all"
                      >
                        <Save className="w-4 h-4 text-white" />
                        <span>حفظ في حزم الأسئلة المحلية 💾</span>
                      </button>
                    </>
                  )}
                </div>

                {aiSavedSuccess && (
                  <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تم حفظ حزمة الأسئلة بنجاح في مكتبة الحزم المحلية! ستجدها الآن في حزم الأسئلة.</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Saved Dedicated Lesson Files Library */}
          {settings.sourceTab === 'lessons' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                <span>🗂️ ملفات الدروس المعزولة المحفوظة على جهازك:</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCreateNewCustomPack}
                    className="px-3 py-1 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-black flex items-center gap-1 shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>➕ إنشاء حزمة أسئلة جديدة يدوياً</span>
                  </button>
                  <span className="text-purple-600 dark:text-purple-300 font-black">({savedLessonFiles.length} ملفاً)</span>
                </div>
              </div>

              {savedLessonFiles.length === 0 ? (
                <div className={`p-8 rounded-2xl border text-center space-y-3 ${isDay ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-slate-950/50 border-slate-800 text-slate-400'}`}>
                  <FolderOpen className="w-10 h-10 text-purple-400 mx-auto opacity-50" />
                  <p className="font-bold text-sm text-slate-700 dark:text-slate-200">لا توجد ملفات دروس محفوظة حتى الآن</p>
                  <p className="text-xs">
                    يمكنك إنشاء حزمة وتأليف أسئلة يدوياً الآن أو استنتاجها وقراءتها من أي نص ومستند.
                  </p>
                  <button
                    onClick={handleCreateNewCustomPack}
                    className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-md"
                  >
                    <Plus className="w-4 h-4" />
                    <span>➕ إنشاء حزمة أسئلة وتأليفها يدوياً</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
                  {savedLessonFiles.map((file) => {
                    const meta = SUBJECT_METAS[file.subject] || SUBJECT_METAS.math;
                    const isActive = settings.activeLessonFileId === file.id;

                    return (
                      <div
                        key={file.id}
                        onClick={() => handleSelectLessonFile(file)}
                        className={`p-4 rounded-2xl border cursor-pointer flex flex-col justify-between gap-3 transition-all ${
                          isActive
                            ? 'bg-emerald-500/15 border-emerald-400 text-emerald-950 dark:text-emerald-100 shadow-lg shadow-emerald-500/20'
                            : isDay
                            ? 'bg-slate-50 border-slate-200 hover:border-purple-400 hover:bg-purple-50/30 text-slate-700'
                            : 'bg-slate-950/60 border-slate-800 hover:border-purple-500/60 hover:bg-slate-900 text-slate-300'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${meta.badge}`}>
                              {meta.icon} {meta.name}
                            </span>
                            <span className="text-[11px] text-slate-500 font-bold">
                              الصف {GRADE_NAMES[file.grade - 1] || file.grade}
                            </span>
                          </div>

                          <h4 className="font-black text-sm line-clamp-1">{file.title}</h4>
                          <div className="text-xs text-purple-600 dark:text-purple-300 font-bold mt-0.5">
                            📕 درس: «{file.lessonName}»
                          </div>
                        </div>

                        <div className={`pt-2 border-t flex items-center justify-between text-xs ${isDay ? 'border-slate-200' : 'border-slate-800/80'}`}>
                          <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                            {localizeDigits(file.questionsCount, settings.digits)} سؤالاً
                          </span>

                          <div className="flex items-center gap-1.5">
                            {/* Manual Edit Button on each saved file card */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenEditor(file.questions, `تعديل ملف: ${file.title}`, file.id);
                              }}
                              className="px-2 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-[11px] flex items-center gap-1 shadow-sm"
                              title="تعديل وتحرير أسئلة هذا الملف يدوياً"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>تعديل</span>
                            </button>

                            <button
                              onClick={(e) => handleDownloadFile(file, e)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-cyan-600 hover:bg-slate-200 dark:hover:bg-slate-800"
                              title="تصدير كملف JSON"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={(e) => handleDeleteFile(file.id, e)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                              title="حذف الملف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => handleSelectLessonFile(file)}
                              className={`px-3 py-1 rounded-xl text-xs font-black flex items-center gap-1 ${
                                isActive
                                  ? 'bg-emerald-500 text-white font-extrabold'
                                  : 'bg-slate-700 hover:bg-slate-600 text-white'
                              }`}
                            >
                              {isActive ? '✓ نشط' : 'تفعيل'}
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

          {/* Tab 4: Smart Built-in Generator */}
          {settings.sourceTab === 'smart' && (
            <div className={`p-4 rounded-2xl border text-xs sm:text-sm leading-relaxed space-y-3 ${isDay ? 'bg-indigo-50/70 border-indigo-200 text-indigo-900' : 'bg-indigo-500/10 border-indigo-500/30 text-indigo-200'}`}>
              <div className="font-extrabold flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span>{currentMeta.icon}</span>
                  <span>
                    {currentMeta.name} — المستوى: الصف {GRADE_NAMES[settings.grade - 1]}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenEditor()}
                  className="px-3 py-1 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1 shadow-sm"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>تخصيص وتعديل الأسئلة يدوياً</span>
                </button>
              </div>
              <p className={isDay ? 'text-slate-600' : 'text-slate-300'}>{currentMeta.smartDesc}</p>
              {settings.lesson && (
                <div className="text-amber-700 dark:text-amber-300 font-bold">
                  📕 سيتم ترشيح وتخصيص الأسئلة لتقتصر 100% على درس «{settings.lesson}».
                </div>
              )}
            </div>
          )}

          {/* Tab 5: Paste Custom Text */}
          {settings.sourceTab === 'paste' && (
            <div className="space-y-3">
              <textarea
                rows={5}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="الصق أسئلتك هنا بصيغة: السؤال | خيار1 | خيار2 | خيار3 | خيار4 | رقم الإجابة (1-4)"
                className={`w-full p-3.5 rounded-2xl border text-xs sm:text-sm font-mono leading-relaxed focus:outline-none focus:border-indigo-500 ${
                  isDay ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950/80 border-slate-700 text-slate-100'
                }`}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPasteText(SAMPLE_TEXT_FORMAT);
                    handleCheckPaste();
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold ${isDay ? 'bg-slate-200 hover:bg-slate-300 text-slate-800' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'}`}
                >
                  ✨ تعبئة نموذج مثال
                </button>
                <button
                  type="button"
                  onClick={handleCheckPaste}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-extrabold text-white shadow-md"
                >
                  🔍 فحص وحفظ ملف الدرس
                </button>

                {settings.customQuestions && settings.customQuestions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleOpenEditor()}
                    className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-extrabold text-white shadow-md flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>✏️ تحرير وتعديل الأسئلة</span>
                  </button>
                )}
              </div>
              {pasteStatus && (
                <div
                  className={`p-3 rounded-xl text-xs font-bold ${
                    pasteStatus.ok
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                      : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                  }`}
                >
                  {pasteStatus.msg}
                </div>
              )}
            </div>
          )}

          {/* Tab 6: Upload File */}
          {settings.sourceTab === 'file' && (
            <div className="space-y-3">
              <label className={`border-2 border-dashed rounded-2xl p-6 block text-center cursor-pointer transition-all ${
                isDay
                  ? 'border-slate-300 hover:border-indigo-500 bg-slate-50 hover:bg-indigo-50/30 text-slate-700'
                  : 'border-slate-700 hover:border-indigo-500 bg-slate-950/40 hover:bg-slate-950/60 text-slate-200'
              }`}>
                <Upload className="w-8 h-8 text-indigo-500 mx-auto mb-2" />
                <span className="block font-bold text-sm">
                  {fileName ? `الملف المحدد: ${fileName}` : 'اضغط لاختيار ملف أسئلة (.txt / .csv / .json)'}
                </span>
                <span className="block text-[11px] text-slate-500 mt-1">
                  سطر لكل سؤال بالصيغة: السؤال | خيار1 | خيار2 | خيار3 | خيار4 | رقم الإجابة
                </span>
                <input
                  type="file"
                  accept=".txt,.csv,.json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              {settings.customQuestions && settings.customQuestions.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleOpenEditor()}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-black text-white shadow-md flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>✏️ تحرير وتعديل أسئلة الملف المرفوع</span>
                </button>
              )}

              {pasteStatus && (
                <div
                  className={`p-3 rounded-xl text-xs font-bold ${
                    pasteStatus.ok
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                      : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                  }`}
                >
                  {pasteStatus.msg}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-700 dark:text-rose-300 text-sm font-bold flex items-center gap-2 animate-bounce">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Action Buttons: Big Launch Button & Optional Edit Button */}
        <div className="space-y-2.5">
          <button
            onClick={handleLaunch}
            disabled={aiGenerating || docAiGenerating}
            className="w-full py-5 rounded-3xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:from-amber-300 hover:to-rose-400 text-slate-950 font-black text-xl sm:text-2xl flex items-center justify-center gap-3 shadow-2xl shadow-orange-500/30 hover:shadow-orange-500/50 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 transition-all"
          >
            <Rocket className={`w-7 h-7 ${aiGenerating || docAiGenerating ? 'animate-spin' : 'animate-bounce'}`} />
            <span>
              {aiGenerating || docAiGenerating
                ? 'جاري استنتاج الأسئلة وتجهيز الطيران...'
                : settings.lesson.trim()
                ? `🚀 استنتاج أسئلة درس «${settings.lesson}» وبدء اللعب`
                : '🚀 ابدأ رحلة الطيران الفضائية'}
            </span>
          </button>

          {(settings.customQuestions && settings.customQuestions.length > 0) && (
            <button
              type="button"
              onClick={() => handleOpenEditor()}
              className={`w-full py-2.5 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                isDay
                  ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                  : 'bg-slate-900/80 hover:bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              <Edit3 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              <span>مراجعة وتعديل الأسئلة الحالية ({localizeDigits(settings.customQuestions.length, settings.digits)} سؤالاً) قبل الانطلاق ✍️</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
