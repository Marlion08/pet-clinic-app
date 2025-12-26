import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY || '');

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query, journalData } = body;

    if (!query) {
      return NextResponse.json({ 
        success: false, 
        error: 'Search query is required' 
      }, { status: 400 });
    }

    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash',
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 2048,
      }
    });

    // Prepare journal summaries for context
    const journalSummaries = journalData.map((j: any) => 
      `- Pet: ${j.petName} (${j.petCategory}), Owner: ${j.ownerName}, Risk: ${j.riskLevel || 'low'}, Mood: ${j.mood}, Concerns: ${j.concerns?.join(', ') || 'None'}, Content: "${j.content?.slice(0, 200)}..."`
    ).join('\n');

    const prompt = `You are an AI assistant helping a veterinary clinic analyze pet health journal entries.

Here are the journal entries data:
${journalSummaries}

User Query: "${query}"

Based on the journal entries above, provide insights that answer the user's query. Focus on:
1. Identifying patterns and trends
2. Highlighting concerning cases that need attention
3. Providing actionable insights for the clinic
4. Suggesting content or outreach strategies based on common concerns

Be specific and reference actual data from the entries where relevant. Format your response in a clear, readable way.`;

    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();

    return NextResponse.json({
      success: true,
      insights: text
    });
  } catch (error) {
    console.error('Error in semantic search:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to perform semantic search' 
    }, { status: 500 });
  }
}
