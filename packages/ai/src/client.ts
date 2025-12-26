// ============================================
// Gemini 3 Pro Client Configuration
// Using the new Google GenAI SDK
// ============================================

import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const API_KEY = process.env.GOOGLE_AI_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_AI_API_KEY;

// Gemini 3 Pro Preview is the default model
const DEFAULT_MODEL = process.env.GOOGLE_AI_MODEL || 'gemini-3-pro-preview';

if (!API_KEY) {
  console.warn('⚠️ Google AI API key not found. AI features will be disabled.');
}

// Initialize the new GenAI client
const genAI = API_KEY ? new GoogleGenAI({ apiKey: API_KEY }) : null;

// Gemini 3 Model names
export const GeminiModels = {
  DEFAULT: DEFAULT_MODEL,
  PRO: 'gemini-3-pro-preview',           // Best for complex reasoning
  FLASH: 'gemini-3-flash-preview',       // Fast, Pro-level intelligence
  IMAGE: 'gemini-3-pro-image-preview',   // Image generation
} as const;

export type GeminiModel = typeof GeminiModels[keyof typeof GeminiModels];

// Re-export ThinkingLevel enum for external use
export { ThinkingLevel };

// Generation config options
interface GenerationOptions {
  model?: GeminiModel;
  thinkingLevel?: ThinkingLevel;
  temperature?: number;  // Default 1.0 for Gemini 3 (recommended)
  maxOutputTokens?: number;
}

// Default options per use case
const defaultOptions: GenerationOptions = {
  model: GeminiModels.PRO,
  thinkingLevel: ThinkingLevel.HIGH,  // Default for complex reasoning
  temperature: 1.0,                    // Gemini 3 recommended default
  maxOutputTokens: 8192,
};

const fastOptions: GenerationOptions = {
  model: GeminiModels.PRO,
  thinkingLevel: ThinkingLevel.LOW,   // Minimizes latency
  temperature: 1.0,
  maxOutputTokens: 2048,
};

const balancedOptions: GenerationOptions = {
  model: GeminiModels.PRO,
  thinkingLevel: ThinkingLevel.HIGH,
  temperature: 1.0,
  maxOutputTokens: 4096,
};

class Gemini3Client {
  private client: GoogleGenAI | null;

  constructor() {
    this.client = genAI;
  }

  isAvailable(): boolean {
    return this.client !== null;
  }

  // Simple text generation with Gemini 3
  async generateText(
    prompt: string,
    options: GenerationOptions = defaultOptions
  ): Promise<{ text: string }> {
    if (!this.client) {
      throw new Error('Gemini AI not initialized. Please set GOOGLE_AI_API_KEY.');
    }

    const response = await this.client.models.generateContent({
      model: options.model || GeminiModels.PRO,
      contents: prompt,
      config: {
        thinkingConfig: {
          thinkingLevel: options.thinkingLevel || ThinkingLevel.HIGH,
        },
        temperature: options.temperature ?? 1.0,
        maxOutputTokens: options.maxOutputTokens || 8192,
      },
    });

    return {
      text: response.text || '',
    };
  }

  // Fast generation with low thinking (for simple tasks)
  async generateFast(prompt: string): Promise<string> {
    const result = await this.generateText(prompt, fastOptions);
    return result.text;
  }

  // Balanced generation (for most tasks)
  async generateBalanced(prompt: string): Promise<string> {
    const result = await this.generateText(prompt, balancedOptions);
    return result.text;
  }

  // Deep reasoning generation (for complex analysis)
  async generateDeep(prompt: string): Promise<string> {
    const result = await this.generateText(prompt, {
      ...defaultOptions,
      thinkingLevel: ThinkingLevel.HIGH,
      maxOutputTokens: 16384,
    });
    return result.text;
  }

  // Multi-turn chat
  async chat(
    conversationId: string,
    messages: Array<{ role: 'user' | 'model'; content: string }>,
    options: GenerationOptions = balancedOptions
  ): Promise<{ text: string }> {
    if (!this.client) {
      throw new Error('Gemini AI not initialized. Please set GOOGLE_AI_API_KEY.');
    }

    // Build contents array with proper structure
    const contents = messages.map(msg => ({
      role: msg.role,
      parts: [{ text: msg.content }],
    }));

    const response = await this.client.models.generateContent({
      model: options.model || GeminiModels.PRO,
      contents,
      config: {
        thinkingConfig: {
          thinkingLevel: options.thinkingLevel || ThinkingLevel.HIGH,
        },
        temperature: options.temperature ?? 1.0,
        maxOutputTokens: options.maxOutputTokens || 8192,
      },
    });

    return {
      text: response.text || '',
    };
  }

  // Image analysis with proper media resolution
  async analyzeImage(
    imageBase64: string,
    mimeType: string,
    prompt: string,
    _mediaResolution: 'media_resolution_low' | 'media_resolution_medium' | 'media_resolution_high' = 'media_resolution_high'
  ): Promise<string> {
    if (!this.client) {
      throw new Error('Gemini AI not initialized. Please set GOOGLE_AI_API_KEY.');
    }

    const response = await this.client.models.generateContent({
      model: GeminiModels.PRO,
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                data: imageBase64,
                mimeType,
              },
            },
          ],
        },
      ],
      config: {
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.HIGH,
        },
        temperature: 1.0,
        maxOutputTokens: 4096,
      },
    });

    return response.text || '';
  }

  // Structured JSON output
  async generateJSON<T>(
    prompt: string,
    schema: Record<string, unknown>,
    options: GenerationOptions = balancedOptions
  ): Promise<T> {
    if (!this.client) {
      throw new Error('Gemini AI not initialized. Please set GOOGLE_AI_API_KEY.');
    }

    const response = await this.client.models.generateContent({
      model: options.model || GeminiModels.PRO,
      contents: prompt,
      config: {
        thinkingConfig: {
          thinkingLevel: options.thinkingLevel || ThinkingLevel.HIGH,
        },
        temperature: options.temperature ?? 1.0,
        maxOutputTokens: options.maxOutputTokens || 8192,
        responseMimeType: 'application/json',
        responseSchema: schema,
      },
    });

    return JSON.parse(response.text || '{}') as T;
  }

  // Streaming generation for real-time responses
  async *generateStream(
    prompt: string,
    options: GenerationOptions = balancedOptions
  ): AsyncGenerator<string, void, unknown> {
    if (!this.client) {
      throw new Error('Gemini AI not initialized. Please set GOOGLE_AI_API_KEY.');
    }

    const response = await this.client.models.generateContentStream({
      model: options.model || GeminiModels.PRO,
      contents: prompt,
      config: {
        thinkingConfig: {
          thinkingLevel: options.thinkingLevel || ThinkingLevel.HIGH,
        },
        temperature: options.temperature ?? 1.0,
        maxOutputTokens: options.maxOutputTokens || 8192,
      },
    });

    for await (const chunk of response) {
      if (chunk.text) {
        yield chunk.text;
      }
    }
  }
}

export const geminiClient = new Gemini3Client();

