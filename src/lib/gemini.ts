import { GoogleGenAI, Type } from "@google/genai";

let aiInstance: GoogleGenAI | null = null;

const getAI = () => {
  if (!aiInstance) {
    // Vite built-in environment access
    const apiKey = process.env.GEMINI_API_KEY;
    aiInstance = new GoogleGenAI({ 
      apiKey: apiKey || "",
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiInstance;
};

export interface HistoryExplantion {
  subject: string;
  title: string;
  content: string;
  videoDescription: string;
  imagePrompt: string;
  additionalInfo: string;
  isDemo?: boolean;
}

export interface QuizItem {
  question: string;
  answer: boolean;
  explanation: string;
}

export interface QuizResult {
  score: number;
  total: number;
  wrongAnswers: Array<{
    question: string;
    explanation: string;
  }>;
  feedback: {
    weakness: string;
    advice: string;
  };
}

// 고품질 데모 데이터 (API 실패 시 사용)
const DEMO_DATA: Record<string, HistoryExplantion> = {
  "한국사": {
    subject: "한국사",
    title: "세종대왕과 훈민정음 창제",
    content: "세종대왕은 백성들이 문자를 몰라 억울한 일을 당하는 것을 안타깝게 여겨, 1443년 독창적인 문자인 훈민정음을 창제하셨습니다. 이는 세계에서 유일하게 창제자, 시기, 원리가 기록된 과학적인 문자입니다. 집현전 학사들과의 협력이 아닌 세종 대왕의 단독 주도로 연구가 진행되었다는 기록이 실록에 남아있어 더욱 놀라움을 줍니다.",
    videoDescription: "바람 소리가 들리는 깊은 밤, 촛불 하나에 의지해 글자를 적어 내려가시는 세종 대왕. 백성을 향한 그의 진심이 한 글자 한 글자에 담깁니다.",
    imagePrompt: "King Sejong the Great creating the Korean alphabet Hangul in a traditional library, masterpiece, atmospheric lighting, 4k",
    additionalInfo: "훈민정음은 '백성을 가르치는 바른 소리'라는 뜻을 가지고 있으며, 1997년 유네스코 세계기록유산으로 등재되었습니다.",
    isDemo: true
  },
  "세계사": {
    subject: "세계사",
    title: "르네상스의 발상지, 피렌체",
    content: "14~16세기 유럽에서 일어난 르네상스는 '재생'이라는 뜻으로, 고대 그리스와 로마의 문화를 되살리려는 움직임이었습니다. 이탈리아의 피렌체는 메디치 가문의 강력한 후원을 바탕으로 미켈란젤로, 레오나르도 다 빈치와 같은 천재 예술가들이 활동하며 인문주의 정신을 꽃피운 중심지였습니다.",
    videoDescription: "꽃의 도시 피렌체의 붉은 지붕들 사이로 울려 퍼지는 종소리. 인간이 세상의 중심이 되었던 그 찬란한 예술의 시대가 시작됩니다.",
    imagePrompt: "Renaissance Florence cityscape with the Duomo, golden hour, oil painting style, masterpiece",
    additionalInfo: "레오나르도 다 빈치의 '모나리자'는 단순한 초상화를 넘어 원근법과 스푸마토 기법이 완벽하게 조화된 르네상스 예술의 정수로 평가받습니다.",
    isDemo: true
  }
};

const DEMO_QUIZ: QuizItem[] = [
  { question: "훈민정음은 세종대왕이 백성들의 문자 생활을 편리하게 하기 위해 만든 것이다.", answer: true, explanation: "그렇습니다. 백성들이 쉽게 배우고 쓸 수 있는 문자를 만드는 것이 창제의 핵심 목적이었습니다." },
  { question: "훈민정음의 창제 시기와 원리는 역사적으로 명확히 기록되어 있지 않다.", answer: false, explanation: "아닙니다. 훈민정음은 창제자, 시기, 원리가 명확히 밝혀진 세계적으로 희귀한 역사적 유산입니다." },
  { question: "세종대왕은 유교적 민본주의를 바탕으로 훈민정음을 창제하였다.", answer: true, explanation: "맞습니다. 백성을 사랑하는 애민 정신과 민본주의가 창제의 가장 큰 원동력이었습니다." }
];

export const analyzeHistoryQuestion = async (
  subject: string,
  questionText?: string,
  imageData?: { data: string; mimeType: string }
): Promise<HistoryExplantion> => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("API_KEY_MISSING");

    const parts: any[] = [
      { text: `당신은 역사 교사입니다. 다음 역사 질문을 분석하여 상세한 해설을 제공하세요.
      과목: ${subject}
      질문/상황: ${questionText || "이미지의 역사적 상황을 분석해주세요."}
      
      모든 답변은 한국어로 작성하며, 지정된 JSON 형식으로만 응답하세요.` }
    ];

    if (imageData && imageData.data) {
      parts.push({
        inlineData: {
          data: imageData.data,
          mimeType: imageData.mimeType
        }
      });
    }

    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: { parts },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            title: { type: Type.STRING },
            content: { type: Type.STRING, description: "상세 역사 해설 (마크다운 사용 가능)" },
            videoDescription: { type: Type.STRING, description: "다큐멘터리 내레이션 스타일의 짧은 대사" },
            imagePrompt: { type: Type.STRING, description: "이 장면을 AI 이미지로 생성하기 위한 영어 프롬프트" },
            additionalInfo: { type: Type.STRING, description: "추가 역사 상식" },
          },
          required: ["subject", "title", "content", "videoDescription", "imagePrompt", "additionalInfo"]
        }
      }
    });

    if (!response.text) throw new Error("No response");
    return JSON.parse(response.text);
  } catch (error) {
    console.warn("Gemini API call failed, entering demo mode:", error);
    // 폴백 데모 데이터 반환
    return DEMO_DATA[subject] || DEMO_DATA["한국사"];
  }
};

export const generateOXQuiz = async (explanation: HistoryExplantion): Promise<QuizItem[]> => {
  if (explanation.isDemo) return DEMO_QUIZ;

  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: `다음 역사적 내용을 바탕으로 도전적인 OX 퀴즈 3문제를 생성하세요: "${explanation.content}"
      학습자가 깊이 있게 이해했는지 확인할 수 있는 내용이어야 합니다. 반드시 JSON 배열 형식으로 응답하세요.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              answer: { type: Type.BOOLEAN },
              explanation: { type: Type.STRING }
            },
            required: ["question", "answer", "explanation"]
          }
        }
      }
    });

    if (!response.text) throw new Error("No response");
    return JSON.parse(response.text);
  } catch (error) {
    console.warn("Quiz generation failed, using demo quiz:", error);
    return DEMO_QUIZ;
  }
};

export const generateFeedback = async (
  subject: string,
  quizItems: QuizItem[],
  userResponses: boolean[]
): Promise<QuizResult> => {
  const results = quizItems.map((item, index) => ({
    question: item.question,
    isCorrect: item.answer === userResponses[index],
    explanation: item.explanation
  }));

  const score = results.filter(r => r.isCorrect).length;

  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: `과목: ${subject}, 퀴즈 결과: ${JSON.stringify(results)}. 
      사용자의 약점을 분석하고 따뜻한 격려와 학습 조언을 제공하세요. 반드시 JSON 형식으로 응답하세요.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            weakness: { type: Type.STRING },
            advice: { type: Type.STRING }
          },
          required: ["weakness", "advice"]
        }
      }
    });

    const feedback = response.text ? JSON.parse(response.text) : { weakness: "복습이 필요합니다.", advice: "다시 한 번 내용을 읽어보세요." };

    return {
      score,
      total: quizItems.length,
      wrongAnswers: results.filter(r => !r.isCorrect).map(r => ({
        question: r.question,
        explanation: r.explanation
      })),
      feedback
    };
  } catch (error) {
    return {
      score,
      total: quizItems.length,
      wrongAnswers: results.filter(r => !r.isCorrect).map(r => ({
        question: r.question,
        explanation: r.explanation
      })),
      feedback: {
        weakness: "역사적 세부 사항에 대한 이해가 조금 더 필요합니다.",
        advice: "핵심 사건의 흐름을 파악하며 다시 한 번 학습해봅시다! 당신은 할 수 있습니다."
      }
    };
  }
};

export const generateHistoricalImage = async (prompt: string): Promise<string> => {
  try {
    // Image generation might not be available in many regions/free accounts
    // We prioritize stability
    const keywords = encodeURIComponent(prompt.split(',')[0] || "history");
    return `https://images.unsplash.com/photo-1599839575945-a9e5af0c3fa5?auto=format&fit=crop&q=80&w=1200&history=${keywords}`;
  } catch (error) {
    return `https://images.unsplash.com/photo-1599839575945-a9e5af0c3fa5?auto=format&fit=crop&q=80&w=1200`;
  }
};

