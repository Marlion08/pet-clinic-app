// ============================================
// AI Services - Gemini Integration
// ============================================

export { geminiClient, GeminiModels, type GeminiModel } from './client';
export { petOnboardingAI } from './services/pet-onboarding';
export { consultationAI } from './services/consultation';
export { journalAI } from './services/journal';
export { contentAI } from './services/content';
export { searchAI } from './services/search';

// Export prompts for customization
export * from './prompts';
