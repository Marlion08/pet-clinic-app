// ============================================
// Journal AI Service (Gemini 3 Pro)
// ============================================

import { geminiClient, ThinkingLevel } from '../client';
import { JOURNAL_PROMPTS } from '../prompts';
import type { Pet, PetJournal, RiskLevel, RiskColorRing } from '@pet-clinic/types';

interface JournalResponse {
  response: string;
  riskAssessment: {
    level: RiskLevel;
    colorRing: RiskColorRing;
    concerns: string[];
    recommendations: string[];
  };
  followUpQuestions: string[];
  shouldEscalate: boolean;
  escalationReason?: string;
}

interface WeeklyPrompt {
  greeting: string;
  personalizedQuestions: string[];
  photoPrompt: string;
  encouragement: string;
}

// Store conversation histories for journal sessions
const journalHistories: Map<string, Array<{ role: 'user' | 'model'; content: string }>> = new Map();

class JournalAI {
  // Start journal conversation
  async startJournalSession(sessionId: string, pet: Pet): Promise<string> {
    const petContext = this.buildPetContext(pet);
    const systemPrompt = JOURNAL_PROMPTS.systemPrompt + `\n\nPet Context:\n${petContext}`;
    
    journalHistories.set(sessionId, [
      { role: 'user', content: `System Instructions: ${systemPrompt}` },
      { role: 'model', content: `Hi! How is ${pet.name} doing today? I'd love to hear how things are going.` },
    ]);
    
    const history = journalHistories.get(sessionId);
    return history && history[1] ? history[1].content : '';
  }

  // Send message in journal conversation
  async sendJournalMessage(sessionId: string, message: string): Promise<string> {
    const history = journalHistories.get(sessionId);
    if (!history) {
      throw new Error('Journal session not found.');
    }

    history.push({ role: 'user', content: message });

    const result = await geminiClient.chat(sessionId, history, {
      thinkingLevel: ThinkingLevel.LOW, // Conversational, faster responses
    });

    history.push({ role: 'model', content: result.text });
    return result.text;
  }

  // Respond to journal entry with risk assessment
  async respondToJournal(
    pet: Pet,
    journalEntry: string,
    recentJournals: PetJournal[]
  ): Promise<JournalResponse> {
    const petContext = this.buildPetContext(pet);
    const recentHistory = recentJournals
      .slice(0, 5)
      .map(j => `[${j.createdAt}] ${j.content}`)
      .join('\n');

    const prompt = JOURNAL_PROMPTS.respondToJournal(petContext, journalEntry, recentHistory);

    const schema = {
      type: 'object',
      properties: {
        response: { type: 'string' },
        riskAssessment: {
          type: 'object',
          properties: {
            level: { type: 'string', enum: ['low', 'mild', 'moderate', 'high', 'critical'] },
            colorRing: { type: 'string', enum: ['green', 'yellow', 'orange', 'red'] },
            concerns: { type: 'array', items: { type: 'string' } },
            recommendations: { type: 'array', items: { type: 'string' } },
          },
          required: ['level', 'colorRing', 'concerns', 'recommendations'],
        },
        followUpQuestions: { type: 'array', items: { type: 'string' } },
        shouldEscalate: { type: 'boolean' },
        escalationReason: { type: 'string' },
      },
      required: ['response', 'riskAssessment', 'followUpQuestions', 'shouldEscalate'],
    };

    return geminiClient.generateJSON<JournalResponse>(prompt, schema, {
      thinkingLevel: ThinkingLevel.HIGH, // Deep reasoning for health assessment
    });
  }

  // Generate weekly check-in prompt
  async generateWeeklyPrompt(pet: Pet, recentJournals: PetJournal[]): Promise<WeeklyPrompt> {
    const recentEvents = recentJournals
      .slice(0, 3)
      .map(j => j.content)
      .join('\n');

    const prompt = JOURNAL_PROMPTS.weeklyPrompt(pet.name, recentEvents);

    const schema = {
      type: 'object',
      properties: {
        greeting: { type: 'string' },
        personalizedQuestions: { type: 'array', items: { type: 'string' } },
        photoPrompt: { type: 'string' },
        encouragement: { type: 'string' },
      },
      required: ['greeting', 'personalizedQuestions', 'photoPrompt', 'encouragement'],
    };

    return geminiClient.generateJSON<WeeklyPrompt>(prompt, schema, {
      thinkingLevel: ThinkingLevel.LOW, // Faster for engagement content
    });
  }

  // Analyze journal trends (for admin)
  async analyzeJournalTrends(
    petId: string,
    journals: PetJournal[]
  ): Promise<{
    overallTrend: 'improving' | 'stable' | 'concerning';
    patterns: string[];
    recommendations: string[];
    riskFactors: string[];
  }> {
    const journalSummary = journals
      .map(j => ({
        date: j.createdAt,
        content: j.content,
        mood: j.mood,
        riskLevel: j.riskAssessment?.level,
      }))
      .slice(0, 20);

    const prompt = `
Analyze these journal entries for health trends and patterns:

${JSON.stringify(journalSummary, null, 2)}

Identify:
1. Overall health trend
2. Behavioral patterns
3. Recommendations for care
4. Any risk factors to watch
`;

    const schema = {
      type: 'object',
      properties: {
        overallTrend: { type: 'string', enum: ['improving', 'stable', 'concerning'] },
        patterns: { type: 'array', items: { type: 'string' } },
        recommendations: { type: 'array', items: { type: 'string' } },
        riskFactors: { type: 'array', items: { type: 'string' } },
      },
      required: ['overallTrend', 'patterns', 'recommendations', 'riskFactors'],
    };

    return geminiClient.generateJSON(prompt, schema, {
      thinkingLevel: ThinkingLevel.HIGH, // Deep analysis for trends
    });
  }

  // Calculate health score from recent journals
  async calculateHealthScore(
    pet: Pet,
    recentJournals: PetJournal[]
  ): Promise<{
    score: number;
    factors: { name: string; impact: 'positive' | 'negative' | 'neutral'; weight: number }[];
    explanation: string;
  }> {
    const prompt = `
Calculate a health score (0-100) for this pet based on recent journals:

Pet Profile:
${this.buildPetContext(pet)}

Recent Journals:
${recentJournals.map(j => j.content).join('\n---\n')}

Consider:
- Activity levels
- Appetite and eating habits
- Mood and behavior
- Any reported symptoms
- Medication compliance
- Overall wellbeing indicators

Provide a score with explanation of contributing factors.
`;

    const schema = {
      type: 'object',
      properties: {
        score: { type: 'number' },
        factors: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              impact: { type: 'string', enum: ['positive', 'negative', 'neutral'] },
              weight: { type: 'number' },
            },
            required: ['name', 'impact', 'weight'],
          },
        },
        explanation: { type: 'string' },
      },
      required: ['score', 'factors', 'explanation'],
    };

    return geminiClient.generateJSON(prompt, schema, {
      thinkingLevel: ThinkingLevel.HIGH,
    });
  }

  // End journal session
  endSession(sessionId: string): void {
    journalHistories.delete(sessionId);
  }

  // Helper to build pet context
  private buildPetContext(pet: Pet): string {
    return `
Name: ${pet.name}
Category: ${pet.category}
Breed: ${pet.breed}
Age: ${pet.ageInMonths} months
Gender: ${pet.gender}
Weight: ${pet.currentWeight} kg
Health Score: ${pet.healthScore || 'Not calculated'}
Risk Level: ${pet.riskLevel}
Known Conditions: ${pet.ailments?.join(', ') || 'None'}
Temperament: ${pet.temperament?.join(', ') || 'Not specified'}
Current Medications: ${pet.currentMedications?.map(m => m.name).join(', ') || 'None'}
    `.trim();
  }
}

export const journalAI = new JournalAI();
