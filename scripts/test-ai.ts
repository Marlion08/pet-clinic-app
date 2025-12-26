#!/usr/bin/env node

/**
 * Test Gemini 3 Pro AI Connection
 * Run with: pnpm test:ai
 */

import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '.env.local' });

const API_KEY = process.env.GOOGLE_AI_API_KEY;
const MODEL_NAME = process.env.GOOGLE_AI_MODEL || 'gemini-3-pro-preview';

async function testGemini3AI() {
  console.log('\n🤖 Testing Gemini 3 Pro AI Connection...\n');

  if (!API_KEY) {
    console.error('❌ GOOGLE_AI_API_KEY not found in .env.local');
    process.exit(1);
  }

  console.log(`📋 Model: ${MODEL_NAME}`);
  console.log(`📋 API Key: ${API_KEY.slice(0, 10)}...`);

  try {
    // Initialize Gemini 3 with new SDK
    const client = new GoogleGenAI({ apiKey: API_KEY });
    console.log('✅ Gemini 3 client initialized');

    // Test simple generation with thinking level
    console.log('\n📝 Testing text generation (ThinkingLevel.LOW)...');
    const prompt = 'Say "Hello from S.S Pet Clinic!" in exactly 5 words.';
    
    const result = await client.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,  // Fast response for simple task
        },
        temperature: 1.0,  // Gemini 3 recommended default
      },
    });
    
    console.log(`✅ Response: "${result.text?.trim()}"`);

    // Test with pet-related prompt using higher thinking
    console.log('\n🐕 Testing pet health analysis (ThinkingLevel.HIGH)...');
    const petPrompt = 'In one sentence, what is the most important thing for a healthy dog?';
    
    const petResult = await client.models.generateContent({
      model: MODEL_NAME,
      contents: petPrompt,
      config: {
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.HIGH,  // Deep reasoning for health advice
        },
        temperature: 1.0,
      },
    });
    
    console.log(`✅ Response: "${petResult.text?.trim()}"`);

    // Test structured JSON output
    console.log('\n📊 Testing structured JSON output...');
    const jsonPrompt = 'List 3 common dog breeds with their typical weight range.';
    
    const jsonResult = await client.models.generateContent({
      model: MODEL_NAME,
      contents: jsonPrompt,
      config: {
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
        temperature: 1.0,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            breeds: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  minWeight: { type: 'number' },
                  maxWeight: { type: 'number' },
                },
                required: ['name', 'minWeight', 'maxWeight'],
              },
            },
          },
          required: ['breeds'],
        },
      },
    });
    
    const jsonData = JSON.parse(jsonResult.text || '{}');
    console.log(`✅ Structured response:`, JSON.stringify(jsonData, null, 2));

    console.log('\n🎉 All Gemini 3 Pro tests passed!\n');
    console.log('📋 Summary:');
    console.log('   - Model: gemini-3-pro-preview');
    console.log('   - Thinking levels: LOW (fast) and HIGH (deep reasoning)');
    console.log('   - Temperature: 1.0 (recommended default)');
    console.log('   - Structured JSON output: ✅');
    console.log('');
    process.exit(0);

  } catch (error: any) {
    console.error('\n❌ Gemini 3 AI test failed:', error.message || error);
    if (error.message?.includes('API_KEY') || error.message?.includes('apiKey')) {
      console.error('💡 Check that your GOOGLE_AI_API_KEY is valid');
    }
    if (error.message?.includes('model') || error.message?.includes('404')) {
      console.error(`💡 The model "${MODEL_NAME}" may not be available.`);
      console.error('   Available Gemini 3 models:');
      console.error('   - gemini-3-pro-preview (recommended)');
      console.error('   - gemini-3-flash-preview (faster, lower cost)');
    }
    process.exit(1);
  }
}

testGemini3AI();
