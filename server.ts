import express from 'express';
import http from 'http';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { extractQuestionsFromTextLocally } from './src/lib/textExtractor.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10mb' }));

// Initialize Google Gen AI with server-side API Key
const apiKey =
  process.env.GEMINI_API_KEY ||
  process.env.API_KEY ||
  process.env.GOOGLE_API_KEY ||
  '';

const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Helper function to query Gemini with fast fallback across supported model aliases
async function generateWithModelFallback(options: {
  contents: string;
  systemInstruction: string;
  temperature: number;
}) {
  const modelsToTry = [
    'gemini-3.8-flash',
    'gemini-3.1-flash-lite',
    'gemini-flash-latest',
  ];

  let lastError: any = null;

  for (const modelName of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: options.contents,
        config: {
          systemInstruction: options.systemInstruction,
          temperature: options.temperature,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            description: 'قائمة الأسئلة المولدة بصيغة اختيار من متعدد',
            items: {
              type: Type.OBJECT,
              properties: {
                q: {
                  type: Type.STRING,
                  description: 'نص السؤال المحدد والدقيق باللغة العربية',
                },
                options: {
                  type: Type.ARRAY,
                  description: 'أربعة خيارات بديلة متجانسة تماماً',
                  items: {
                    type: Type.STRING,
                  },
                },
                answer: {
                  type: Type.INTEGER,
                  description: 'فهرس الإجابة الصحيحة بالضبط من 0 إلى 3',
                },
                explanation: {
                  type: Type.STRING,
                  description: 'شرح موجز ودقيق يؤكد سبب صحة الإجابة',
                },
              },
              required: ['q', 'options', 'answer'],
            },
          },
        },
      });

      if (response && response.text) {
        return { text: response.text, modelUsed: modelName };
      }
    } catch (err: any) {
      console.warn(`Model ${modelName} failed or unavailable:`, err?.message || err);
      lastError = err;
    }
  }

  throw lastError || new Error('تعذر استدعاء نماذج الذكاء الاصطناعي');
}

// API endpoint to generate or extract questions via Google AI (Gemini)
app.post('/api/gemini/generate-questions', async (req, res) => {
  const { subject, subjectName, grade, lesson, count = 10, rawText } = req.body;

  if (!subject && !rawText) {
    return res.status(400).json({ error: 'المادة أو النص مطلوبان' });
  }

  const hasRawText = Boolean(rawText && typeof rawText === 'string' && rawText.trim().length > 0);

  let prompt = '';
  let systemInstruction = '';

  if (hasRawText) {
    systemInstruction =
      'أنت أستاذ تربوي وخبير في استيعاب المقروء وتصميم الاختبارات المعيارية. مهمتك هي قراءة النص المرفق بعناية تامة واستخراج أسئلة دقيقة مبنية 100% على الحقائق والأرقام والتعريفات الواردة في النص فقط دون أي هلوسة أو خروج عن النص.';

    prompt = `قراءة وفهم النص التالي واستخراج ${count} أسئلة حصرية ومتنوعة منه:

=== النص المعتمد (المصدر الحصري للأسئلة) ===
${rawText.trim()}
============================================

المعايير الإلزامية:
1. الاعتماد الحصري التام: جميع الأسئلة والإجابات الصحيحة مستنتجة حصرياً من النص أعلاه فقط.
2. تجانس الخيارات الأربعة: كل سؤال يحتوي على 4 خيارات متكافئة لغوياً ومعرفياً من نفس الفئة (مثلاً: 4 كواكب، 4 أرقام متقاربة، 4 مصطلحات علمية).
3. تحديد الإجابة: حقل answer هو فهرس الإجابة الصحيحة بالضبط (0 أو 1 أو 2 أو 3).
4. توثيق الشرح: في حقل explanation اذكر الاقتباس أو الجملة المباشرة من النص التي تثبت الإجابة (مثال: 'ورد في النص: "..."').
5. التنوع: غطِ مختلف فقرات ومفاهيم النص، وتجنب تكرار صيغ الأسئلة.

المستوى التعليمي المستهدف: الصف ${grade || 5} ${lesson ? `— الدرس: «${lesson}»` : ''}`;
  } else {
    systemInstruction =
      'أنت خبير مناهج تعليمية ومصمم أسئلة تفاعلية ذكية. قم بصياغة أسئلة شيقة ومتقنة تناسب المنهاج والصف الدراسي المحدد.';

    prompt = `قم بتوليد ${count} أسئلة اختيار من متعدد فريدة وغير مكررة باللغة العربية لمادة ${subjectName || subject}، الصف ${grade || 5}.
الموضوع والدرس: ${
      lesson
        ? `«${lesson}» (هام جداً: يجب أن تكون جميع الأسئلة متمحورة 100% حول درس «${lesson}» فقط ومطابقة لمنهاجه)`
        : 'أسئلة عامة ومحورية في المنهاج الدراسي لهذا الصف'
    }

المعايير الصارمة:
- كل سؤال يحتوي على 4 خيارات متقاربة ومنطقية وغير متكررة، مع تحديد رقم الإجابة الصحيحة (0 أو 1 أو 2 أو 3).
- الخيارات الأربعة يجب أن تكون من نفس النوع النحوي والمعرفي (خيارات متجانسة وواقعية وليست عشوائية).
- توضيح شرح تعليمي ممتع ومختصر في حقل explanation لكل سؤال.`;
  }

  try {
    const result = await generateWithModelFallback({
      contents: prompt,
      systemInstruction,
      temperature: hasRawText ? 0.15 : 0.65,
    });

    let cleanJson = result.text.trim();
    if (cleanJson.startsWith('```')) {
      cleanJson = cleanJson.replace(/^```(?:json)?\n?/, '').replace(/```$/, '').trim();
    }

    const parsed = JSON.parse(cleanJson);
    const questionsArray = Array.isArray(parsed) ? parsed : parsed.questions || [];

    const validQuestions = questionsArray.filter(
      (item: any) =>
        item &&
        typeof item.q === 'string' &&
        item.q.trim().length > 0 &&
        Array.isArray(item.options) &&
        item.options.length === 4 &&
        typeof item.answer === 'number' &&
        item.answer >= 0 &&
        item.answer <= 3
    );

    if (validQuestions.length > 0) {
      return res.json({
        success: true,
        questions: validQuestions,
        source: `Google Gemini AI (${result.modelUsed})`,
        lesson: lesson || '',
        grade,
        subject,
      });
    }

    throw new Error('لم ترجع النماذج أسئلة مطابقة للشروط');
  } catch (error: any) {
    console.warn('Gemini API call failed, falling back to local textExtractor/bank:', error?.message);

    if (hasRawText) {
      const localExtracted = extractQuestionsFromTextLocally(rawText, count);
      if (localExtracted.length > 0) {
        return res.json({
          success: true,
          questions: localExtracted,
          source: 'محرك استنتاج النصوص الذكي (100% من النص المرفق)',
          lesson: lesson || '',
          grade,
          subject,
        });
      }
    }

    return res.status(500).json({
      error: error?.message || 'فشل التوليد عبر الذكاء الاصطناعي',
    });
  }
});

// Vite middleware in dev or static serving in production
async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

startServer();
