/**
 * languageService — OPTIONAL multilingual layer for awareness messages and
 * plain-language alert text.
 *
 * Two-mode by design:
 *   - If config.geminiApiKey is set, we call the Google Gemini free-tier API
 *     (server-side only — the key never reaches the app bundle).
 *   - Otherwise we use a deterministic MOCK so the whole system works with NO key.
 *
 * Scope is deliberately narrow: this layer only phrases/translates advisory text.
 * It never computes risk and never changes a decision — risk always comes from the
 * ML model / rule layer. Generated text is advisory and should be reviewed before
 * public distribution.
 */

import { config } from '../config.js';
import type { RiskLevel } from '@jalrakshak/shared';

export type SupportedLang = 'en' | 'hi' | 'as' | 'bn' | 'kha';
const KNOWN_LANGS: SupportedLang[] = ['en', 'hi', 'as', 'bn', 'kha'];

export interface AwarenessRequest {
  district: string;
  riskLevel: RiskLevel;
  disease?: string;
  language: string;
}
export interface AlertTextRequest {
  district: string;
  riskLevel: RiskLevel;
  week: string;
  probability: number;
  topFactors: string[];
  language: string;
}
export interface LanguageResult {
  text: string;
  language: SupportedLang;
  source: 'gemini' | 'mock';
}

function normalizeLang(lang: string): SupportedLang {
  const l = (lang || 'en').toLowerCase();
  return (KNOWN_LANGS as string[]).includes(l) ? (l as SupportedLang) : 'en';
}

export function isGeminiEnabled(): boolean {
  return config.geminiApiKey.length > 0;
}

// ---------------------------------------------------------------------------
// MOCK templates (used when no key). English is complete; others are short,
// clearly-provisional translations to be reviewed by native speakers.
// ---------------------------------------------------------------------------

const AWARENESS: Record<SupportedLang, { intro: (d: string, r: RiskLevel) => string; tips: string[] }> = {
  en: {
    intro: (d, r) => `Water-borne illness risk in ${d} is currently ${r.toUpperCase()}. Please take precautions:`,
    tips: [
      'Drink only boiled or treated water.',
      'Wash hands with soap before eating and after using the toilet.',
      'Use ORS for diarrhoea and visit the nearest health centre if symptoms are severe.',
      'Keep water sources covered and away from waste.',
    ],
  },
  hi: {
    intro: (d, r) => `${d} में जलजनित बीमारी का खतरा इस समय ${r.toUpperCase()} है। कृपया सावधानी बरतें:`,
    tips: [
      'केवल उबला या शुद्ध किया हुआ पानी पिएँ।',
      'खाने से पहले और शौच के बाद साबुन से हाथ धोएँ।',
      'दस्त होने पर ओआरएस लें और गंभीर लक्षण होने पर नजदीकी स्वास्थ्य केंद्र जाएँ।',
      'पानी के स्रोत को ढककर रखें और कचरे से दूर रखें।',
    ],
  },
  as: {
    intro: (d, r) => `${d}ত পানীজনিত ৰোগৰ আশংকা এতিয়া ${r.toUpperCase()}। অনুগ্ৰহ কৰি সাৱধান হওক:`,
    tips: [
      'কেৱল উতলোৱা বা বিশুদ্ধ পানী খাওক।',
      'খোৱাৰ আগত আৰু শৌচৰ পিছত চাবোনেৰে হাত ধুৱক।',
      'পাতল পায়খানা হ’লে ORS খাওক, গুৰুতৰ হ’লে স্বাস্থ্য কেন্দ্ৰলৈ যাওক।',
    ],
  },
  bn: {
    intro: (d, r) => `${d}-তে জলবাহিত রোগের ঝুঁকি এখন ${r.toUpperCase()}। অনুগ্রহ করে সতর্ক থাকুন:`,
    tips: [
      'শুধু ফোটানো বা বিশুদ্ধ জল পান করুন।',
      'খাওয়ার আগে ও শৌচের পরে সাবান দিয়ে হাত ধুয়ে নিন।',
      'ডায়রিয়া হলে ORS নিন, গুরুতর হলে স্বাস্থ্যকেন্দ্রে যান।',
    ],
  },
  kha: {
    intro: (d, r) => `Ka jingeh ka pop na ka um ha ${d} ka long ${r.toUpperCase()} mynta. Sngewbha peit shaphang:`,
    tips: [
      'Dih tang ka um ba la pyllait lane ba la pynkhuid.',
      'Sait kti bad sabon hadien ban bam bad hadien ka jingiaid iing.',
      'Lah ka diarrhoea, dih ORS bad leit sha ka health centre khnang lada sngew sngew.',
    ],
  },
};

export function mockAwareness(req: AwarenessRequest): LanguageResult {
  const lang = normalizeLang(req.language);
  const a = AWARENESS[lang];
  const diseaseNote = req.disease ? ` (${req.disease})` : '';
  const text = `${a.intro(req.district, req.riskLevel)}${diseaseNote}\n- ${a.tips.join('\n- ')}`;
  return { text, language: lang, source: 'mock' };
}

const ALERT_LEAD: Record<SupportedLang, (d: string, r: RiskLevel, pct: number) => string> = {
  en: (d, r, p) => `Advisory: ${r.toUpperCase()} water-borne outbreak risk in ${d} (~${p}%).`,
  hi: (d, r, p) => `सूचना: ${d} में जलजनित प्रकोप का ${r.toUpperCase()} खतरा (~${p}%)।`,
  as: (d, r, p) => `জাননী: ${d}ত পানীজনিত প্ৰাদুৰ্ভাৱৰ ${r.toUpperCase()} আশংকা (~${p}%)।`,
  bn: (d, r, p) => `বিজ্ঞপ্তি: ${d}-তে জলবাহিত প্রাদুর্ভাবের ${r.toUpperCase()} ঝুঁকি (~${p}%)।`,
  kha: (d, r, p) => `Jingpyntip: ${r.toUpperCase()} ka jingeh outbreak um ha ${d} (~${p}%).`,
};

const ALERT_TAIL: Record<SupportedLang, string> = {
  en: 'Please verify locally. Decision support only, not a confirmed outbreak.',
  hi: 'कृपया स्थानीय स्तर पर पुष्टि करें। यह केवल निर्णय-सहायता है, पुष्ट प्रकोप नहीं।',
  as: 'অনুগ্ৰহ কৰি স্থানীয়ভাৱে নিশ্চিত কৰক। ই কেৱল সিদ্ধান্ত-সহায়, নিশ্চিত প্ৰাদুৰ্ভাৱ নহয়।',
  bn: 'অনুগ্রহ করে স্থানীয়ভাবে যাচাই করুন। এটি কেবল সিদ্ধান্ত-সহায়তা, নিশ্চিত প্রাদুর্ভাব নয়।',
  kha: 'Sngewbha pynshisha ha shnong. Kane ka dei tang jingirap thymmai, kam dei outbreak ba la pynshisha.',
};

export function mockAlertText(req: AlertTextRequest): LanguageResult {
  const lang = normalizeLang(req.language);
  const pct = Math.round(req.probability * 100);
  const factors = req.topFactors.slice(0, 3).join('; ');
  const text = `${ALERT_LEAD[lang](req.district, req.riskLevel, pct)} ${factors ? factors + '. ' : ''}${ALERT_TAIL[lang]}`;
  return { text, language: lang, source: 'mock' };
}

// ---------------------------------------------------------------------------
// Real Gemini call (only when a key is configured).
// ---------------------------------------------------------------------------

async function callGemini(prompt: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${config.geminiModel}:generateContent?key=${config.geminiApiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) throw new Error('Gemini returned no text');
  return text;
}

const LANG_LABEL: Record<SupportedLang, string> = {
  en: 'English', hi: 'Hindi', as: 'Assamese', bn: 'Bengali', kha: 'Khasi',
};

export async function generateAwareness(req: AwarenessRequest): Promise<LanguageResult> {
  const lang = normalizeLang(req.language);
  if (!isGeminiEnabled()) return mockAwareness(req);
  try {
    const prompt =
      `Write a short public-health awareness message in ${LANG_LABEL[lang]} for residents of ` +
      `${req.district}. Current water-borne illness risk is ${req.riskLevel}` +
      `${req.disease ? ` (suspected ${req.disease})` : ''}. Give 3-4 simple prevention tips ` +
      `(boiling water, hygiene, ORS, seeking care). Plain language, no alarm, <90 words.`;
    const text = await callGemini(prompt);
    return { text, language: lang, source: 'gemini' };
  } catch (err) {
    console.warn(`[language] Gemini failed (${(err as Error).message}); using mock.`);
    return mockAwareness(req);
  }
}

export async function generateAlertText(req: AlertTextRequest): Promise<LanguageResult> {
  const lang = normalizeLang(req.language);
  if (!isGeminiEnabled()) return mockAlertText(req);
  try {
    const prompt =
      `Translate and simplify this early-warning advisory into ${LANG_LABEL[lang]}. Keep it factual ` +
      `and non-alarming, and keep the caveat that it is decision support, not a confirmed outbreak. ` +
      `District: ${req.district}. Risk: ${req.riskLevel} (~${Math.round(req.probability * 100)}%). ` +
      `Key factors: ${req.topFactors.join('; ')}.`;
    const text = await callGemini(prompt);
    return { text, language: lang, source: 'gemini' };
  } catch (err) {
    console.warn(`[language] Gemini failed (${(err as Error).message}); using mock.`);
    return mockAlertText(req);
  }
}
