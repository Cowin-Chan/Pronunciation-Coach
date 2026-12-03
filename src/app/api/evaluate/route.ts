import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { isPinRequired, verifyPin } from "@/lib/pin";
import type { EvaluationRating, EvaluationResult } from "@/lib/types";

const MAX_AUDIO_BYTES = 6 * 1024 * 1024; // 6 MB safety cap
const VALID_RATINGS: EvaluationRating[] = [
  "Native-like",
  "Clear",
  "Needs Practice",
  "Unclear",
];

function normalizeMimeType(rawType: string | undefined): string {
  const base = (rawType || "").split(";")[0].trim().toLowerCase();
  if (
    base === "audio/mp4" ||
    base === "audio/m4a" ||
    base === "audio/x-m4a" ||
    base === "audio/aac"
  ) {
    return "audio/mp4";
  }
  if (base === "audio/webm" || base === "video/webm") {
    return "audio/webm";
  }
  if (base === "audio/ogg" || base === "audio/opus") {
    return "audio/ogg";
  }
  if (base === "audio/wav" || base === "audio/wave" || base === "audio/x-wav") {
    return "audio/wav";
  }
  if (base === "audio/mpeg" || base === "audio/mp3") {
    return "audio/mpeg";
  }
  return "audio/webm";
}

function clampScore(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function normalizeRating(
  value: unknown,
  score: number
): EvaluationRating {
  if (typeof value === "string") {
    const match = VALID_RATINGS.find(
      (r) => r.toLowerCase() === value.trim().toLowerCase()
    );
    if (match) return match;
  }
  if (score >= 90) return "Native-like";
  if (score >= 75) return "Clear";
  if (score >= 45) return "Needs Practice";
  return "Unclear";
}

function normalizeStringList(
  value: unknown,
  fallback: string[],
  maxItems: number
): string[] {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
  return cleaned.length > 0 ? cleaned : fallback;
}

export async function POST(request: NextRequest) {
  try {
    // 1. Optional PIN protection
    if (isPinRequired()) {
      const headerPin = request.headers.get("x-app-pin");
      if (!verifyPin(headerPin)) {
        return NextResponse.json(
          {
            error: "Access PIN required or invalid.",
            code: "PIN_REQUIRED",
          },
          { status: 401 }
        );
      }
    }

    // 2. Server-only Gemini API key check
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Server is missing GEMINI_API_KEY. Add it to .env.local (local) or Vercel Environment Variables.",
          code: "MISSING_API_KEY",
        },
        { status: 500 }
      );
    }

    // 3. Parse multipart form data
    const formData = await request.formData();
    const audio = formData.get("audio");
    const targetWord = String(formData.get("targetWord") || "").trim();
    const languageCode = String(formData.get("languageCode") || "fr-FR").trim();
    const languageName = String(formData.get("languageName") || "French").trim();
    const ipa = String(formData.get("ipa") || "").trim();

    if (!targetWord || targetWord.length > 120) {
      return NextResponse.json(
        { error: "Please provide a valid target word to practice." },
        { status: 400 }
      );
    }

    if (!(audio instanceof File)) {
      return NextResponse.json(
        { error: "No audio recording was received." },
        { status: 400 }
      );
    }

    if (audio.size === 0) {
      return NextResponse.json(
        { error: "The recording was empty. Please speak clearly and try again." },
        { status: 400 }
      );
    }

    if (audio.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Recording is too long. Please keep it under 12 seconds." },
        { status: 413 }
      );
    }

    const arrayBuffer = await audio.arrayBuffer();
    const base64Audio = Buffer.from(arrayBuffer).toString("base64");
    const mimeType = normalizeMimeType(audio.type);

    // 4. Call Gemini with structured JSON output
    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

    const prompt = [
      `You are a warm, precise, expert ${languageName} (${languageCode}) pronunciation coach.`,
      `Listen carefully to the user's audio recording. They are trying to pronounce the ${languageName} word or phrase: "${targetWord}"${ipa ? ` (standard IPA: ${ipa})` : ""}.`,
      "",
      "Evaluate ONLY what is actually audible in the recording:",
      "- If the recording is silent, unintelligible, background noise only, or a completely different word, give a low score (0-35), set rating to \"Unclear\", honestly state what you heard, and give helpful tips to try again.",
      "- Otherwise, assess vowel quality, consonant articulation, nasalization, silent letters, rhythm, and naturalness for a native speaker.",
      "- Score guidelines: 90-100 = Native-like, 75-89 = Clear, 45-74 = Needs Practice, 0-44 = Unclear.",
      "- Keep `whatWasHeard` concise (1 short sentence describing phonetically or in plain words what the speaker pronounced).",
      "- Provide 1 to 2 concise `goodPoints` highlighting what the learner did well.",
      "- Provide 2 to 3 concrete, physical `tips` focused on exact mouth, tongue, lip, and airflow placement (e.g., rounding lips, keeping tongue tip behind bottom teeth, softening the uvular r, letting air pass through the nose, dropping silent final consonants).",
      "- Write all feedback in clear, encouraging English.",
    ].join("\n");

    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Audio,
              },
            },
            { text: prompt },
          ],
        },
      ],
      config: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: {
              type: Type.INTEGER,
              description: "Pronunciation accuracy score from 0 to 100.",
            },
            rating: {
              type: Type.STRING,
              enum: ["Native-like", "Clear", "Needs Practice", "Unclear"],
              description: "Overall pronunciation rating category.",
            },
            whatWasHeard: {
              type: Type.STRING,
              description:
                "Concise description of what was actually heard in the recording.",
            },
            goodPoints: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "1 to 2 specific strengths in the user's attempt.",
            },
            tips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                "2 to 3 concrete physical mouth, tongue, lip, or airflow tips to improve.",
            },
          },
          required: ["score", "rating", "whatWasHeard", "goodPoints", "tips"],
        },
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      return NextResponse.json(
        { error: "Gemini returned an empty response. Please try again." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText) as Partial<EvaluationResult>;
    const score = clampScore(parsed.score);
    const result: EvaluationResult = {
      score,
      rating: normalizeRating(parsed.rating, score),
      whatWasHeard:
        typeof parsed.whatWasHeard === "string" &&
        parsed.whatWasHeard.trim().length > 0
          ? parsed.whatWasHeard.trim()
          : "Could not clearly transcribe the audio.",
      goodPoints: normalizeStringList(
        parsed.goodPoints,
        ["Clear recording volume and pacing."],
        3
      ),
      tips: normalizeStringList(
        parsed.tips,
        [
          "Listen to the model pronunciation once more and mirror the vowel shape.",
          "Speak slightly slower with relaxed, deliberate mouth movement.",
        ],
        3
      ),
    };

    return NextResponse.json(result);
  } catch (err: unknown) {
    console.error("[/api/evaluate] Error:", err);

    const message = err instanceof Error ? err.message : String(err);
    if (message.includes("429") || message.toLowerCase().includes("quota")) {
      return NextResponse.json(
        {
          error:
            "Gemini free-tier rate limit reached. Wait a few seconds and try again.",
        },
        { status: 429 }
      );
    }
    if (
      message.includes("API_KEY_INVALID") ||
      message.includes("401") ||
      message.includes("403")
    ) {
      return NextResponse.json(
        {
          error:
            "Gemini API key was rejected. Double-check GEMINI_API_KEY in your environment variables.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        error: "Could not analyze the recording right now. Please try again.",
      },
      { status: 500 }
    );
  }
}
