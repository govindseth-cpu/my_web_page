import { GoogleGenAI } from '@google/genai';
import { env, isGeminiConfigured } from './env.js';
import { ServiceConfigError } from '../utils/errors.js';

let geminiInstance = null;

/**
 * Returns the configured Google GenAI client.
 * GEMINI_API_KEY is stored strictly on the backend.
 */
export function getGeminiClient() {
  if (!isGeminiConfigured()) {
    throw new ServiceConfigError(
      'Google Gemini API key is not configured. Please set GEMINI_API_KEY in backend/.env.',
      ['GEMINI_API_KEY']
    );
  }

  if (!geminiInstance) {
    geminiInstance = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }

  return geminiInstance;
}

export function getGeminiModelName() {
  return env.geminiModel;
}

