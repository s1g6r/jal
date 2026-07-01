import { Router } from 'express';
import {
  generateAwareness,
  generateAlertText,
  isGeminiEnabled,
} from '../services/languageService.js';

export const languageRouter = Router();

// GET /language/health -> whether the real Gemini layer is active
languageRouter.get('/language/health', (_req, res) => {
  res.json({ geminiEnabled: isGeminiEnabled(), fallback: 'mock' });
});

// POST /language/awareness { district, riskLevel, disease?, language }
languageRouter.post('/language/awareness', async (req, res, next) => {
  try {
    const { district, riskLevel, disease, language } = req.body ?? {};
    if (!district || !riskLevel) {
      return res.status(400).json({ error: 'district and riskLevel are required' });
    }
    res.json(await generateAwareness({ district, riskLevel, disease, language: language ?? 'en' }));
  } catch (err) {
    next(err);
  }
});

// POST /language/alert { district, riskLevel, week, probability, topFactors, language }
languageRouter.post('/language/alert', async (req, res, next) => {
  try {
    const { district, riskLevel, week, probability, topFactors, language } = req.body ?? {};
    if (!district || !riskLevel) {
      return res.status(400).json({ error: 'district and riskLevel are required' });
    }
    res.json(
      await generateAlertText({
        district,
        riskLevel,
        week: week ?? '',
        probability: typeof probability === 'number' ? probability : 0,
        topFactors: Array.isArray(topFactors) ? topFactors : [],
        language: language ?? 'en',
      })
    );
  } catch (err) {
    next(err);
  }
});
