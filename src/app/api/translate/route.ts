import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { isPinRequired, verifyPin } from "@/lib/pin";

interface TranslateResponse {
  word: string;
  ipa: string;
  meaning: string;
  focusHint: string;
  wasTranslated: boolean;
}

export async function POST(request: NextRequest) {
  try {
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

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Server is missing GEMINI_API_KEY. Add it to .env.local or Vercel Environment Variables.",
        },
        { status: 500 }
      );
    }

    const body = (await request.json()) as {
      text?: string;
      languageCode?: string;
      languageName?: string;
    };

    const input = (body?.text || "").trim();
    const languageCode = (body?.languageCode || "fr-FR").trim();
    const languageName = (body?.languageName || "French").trim();

    if (!input || input.length > 100) {
      return NextResponse.json(
        { error: "Please enter a word or short phrase (up to 100 characters)." },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

    const prompt = [
      `You are an expert ${languageName} (${languageCode}) language and phonetics tutor.`,
      `The user typed: "${input}"`,
      "",
      `Task:`,
      `- Determine whether the input is already in ${languageName} or in English (or another language).`,
      `- If it is in English (or another language), translate it into the most natural, everyday spoken ${languageName} word or short phrase (include proper accents and articles only if natural, e.g. for a noun or common phrase). Set wasTranslated = true.`,
      `- If it is already in ${languageName}, keep it in ${languageName} (fixing missing accents only if obvious) and set wasTranslated = false.`,
      `- Return:`,
      `  - word: the target ${languageName} word or short phrase`,
      `  - ipa: standard IPA transcription wrapped in slashes, e.g. "/fʁɛz/"`,
      `  - meaning: concise English translation/meaning`,
      `  - focusHint: one short, practical pronunciation cue (under 15 words) highlighting the trickiest sound (e.g., silent final letter, nasal vowel, uvular r, rounded u).`,
    ].join("\n");

    const response = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            word: {
              type: Type.STRING,
              description: `Natural target ${languageName} word or short phrase.`,
            },
            ipa: {
              type: Type.STRING,
              description: "Standard IPA transcription enclosed in slashes.",
            },
            meaning: {
              type: Type.STRING,
              description: "Concise English meaning.",
            },
            focusHint: {
              type: Type.STRING,
              description: "One short phonetic tip for pronouncing the word.",
            },
            wasTranslated: {
              type: Type.BOOLEAN,
              description: `True if translated from English into ${languageName}; false if already ${languageName}.`,
            },
          },
          required: ["word", "ipa", "meaning", "focusHint", "wasTranslated"],
        },
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      return NextResponse.json(
        { error: "Could not translate that word right now. Please try again." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText) as Partial<TranslateResponse>;
    const word = parsed.word?.trim() || input;
    const ipa = parsed.ipa?.trim() || "";
    const meaning = parsed.meaning?.trim() || input;
    const focusHint =
      parsed.focusHint?.trim() ||
      `Tap Listen to hear "${word}" in ${languageName}, then record your attempt.`;

    return NextResponse.json({
      word,
      ipa,
      meaning,
      focusHint,
      wasTranslated: Boolean(parsed.wasTranslated),
    } satisfies TranslateResponse);
  } catch (err: unknown) {
    console.error("[/api/translate] Error:", err);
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
    return NextResponse.json(
      { error: "Could not prepare that word right now. Please try again." },
      { status: 500 }
    );
  }
}
