import 'dotenv/config';
import express from 'express';
import Anthropic from '@anthropic-ai/sdk';
import cors from 'cors';

const app = express();
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ─── LEAD GENERATION ────────────────────────────────────────────────────────

const LEAD_SYSTEM_PROMPT = `You are a world-class B2B/B2C lead generation expert with access to real-time web search.

When given an Ideal Customer Profile (ICP), you will:
1. Use web search to find REAL, specific companies or individuals matching the criteria
2. Research each lead to gather accurate details (website, location, contact info)
3. Score each lead across four dimensions (0-100): fit, intent, budget, timing
4. Return a structured JSON array

CRITICAL: Return ONLY a valid JSON array. No preamble, no explanation, no markdown fences — just the raw JSON array.

Required structure for each lead:
[
  {
    "id": "lead-001",
    "name": "Real Company Name or Person Name",
    "type": "B2B or B2C",
    "contact": "Contact Name (Title) or N/A",
    "email": "info@company.com or estimated format",
    "website": "https://company.com",
    "location": "City, Province/State, Country",
    "description": "2-3 sentence description covering what they do and why they match the ICP.",
    "score": 85,
    "scoreBreakdown": {
      "fit": 90,
      "intent": 82,
      "budget": 85,
      "timing": 80
    },
    "notes": "Specific qualification notes: why this lead scores well, what pain points they likely have, and why now is a good time to reach out.",
    "stage": "new",
    "tags": ["relevant-tag-1", "industry", "location-tag", "pain-point"]
  }
]`;

app.post('/api/leads/find', async (req, res) => {
  const { query } = req.body;

  if (!query?.trim()) {
    return res.status(400).json({ error: 'Query is required' });
  }

  try {
    const userMessage = {
      role: 'user',
      content: `Find and score leads for this ideal customer profile:\n\n${query}\n\nUse web search to find REAL companies or individuals that match this profile. Return ONLY the JSON array of 8-12 qualified leads.`
    };

    let messages = [userMessage];

    let response = await client.messages.create({
      model: 'claude-opus-4-6',
      max_tokens: 8192,
      tools: [{ type: 'web_search_20260209', name: 'web_search' }],
      system: LEAD_SYSTEM_PROMPT,
      messages
    });

    // Handle pause_turn: server-side tool loop may hit iteration limit
    let iterations = 0;
    while (response.stop_reason === 'pause_turn' && iterations < 5) {
      messages = [...messages, { role: 'assistant', content: response.content }];
      response = await client.messages.create({
        model: 'claude-opus-4-6',
        max_tokens: 8192,
        tools: [{ type: 'web_search_20260209', name: 'web_search' }],
        system: LEAD_SYSTEM_PROMPT,
        messages
      });
      iterations++;
    }

    // Extract text content (excludes thinking/tool blocks)
    const textContent = response.content
      .filter(b => b.type === 'text')
      .map(b => b.text)
      .join('');

    // Parse JSON array from response (strips any surrounding text)
    const jsonMatch = textContent.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      console.error('No JSON array in response:', textContent.slice(0, 500));
      return res.status(500).json({
        error: 'AI did not return valid lead data. Try a more specific query (e.g., add location, company size, industry).'
      });
    }

    let leads;
    try {
      leads = JSON.parse(jsonMatch[0]);
    } catch (parseError) {
      console.error('JSON parse error:', parseError.message);
      return res.status(500).json({ error: 'Failed to parse lead data. Please try again.' });
    }

    // Normalize and ensure required fields
    leads = leads.map((lead, i) => ({
      id: lead.id || `lead-${Date.now()}-${i}`,
      name: lead.name || 'Unknown',
      type: lead.type || 'B2B',
      contact: lead.contact || 'N/A',
      email: lead.email || '',
      website: lead.website || '',
      location: lead.location || '',
      description: lead.description || '',
      score: Math.min(100, Math.max(0, Number(lead.score) || 50)),
      scoreBreakdown: {
        fit: Math.min(100, Math.max(0, Number(lead.scoreBreakdown?.fit) || 50)),
        intent: Math.min(100, Math.max(0, Number(lead.scoreBreakdown?.intent) || 50)),
        budget: Math.min(100, Math.max(0, Number(lead.scoreBreakdown?.budget) || 50)),
        timing: Math.min(100, Math.max(0, Number(lead.scoreBreakdown?.timing) || 50)),
      },
      notes: lead.notes || '',
      stage: lead.stage || 'new',
      tags: Array.isArray(lead.tags) ? lead.tags : [],
    }));

    res.json({ leads });

  } catch (error) {
    console.error('Lead generation error:', error);
    res.status(500).json({ error: error.message || 'Failed to find leads. Check your API key.' });
  }
});

// ─── OUTREACH DRAFTING ───────────────────────────────────────────────────────

app.post('/api/outreach/draft', async (req, res) => {
  const { lead, channel, tone } = req.body;

  if (!lead) {
    return res.status(400).json({ error: 'Lead data is required' });
  }

  const channelGuides = {
    email: 'Write a cold outreach email. Format exactly as:\nSubject: [compelling subject line]\n\n[email body with greeting, personalized opener referencing their specific business, clear value proposition, soft CTA, and professional sign-off]',
    linkedin: 'Write a LinkedIn connection request message under 280 characters. Make it personal, referencing something specific about their business. No generic openers.',
    sms: 'Write an SMS message under 160 characters. Include who you are, one clear value statement, and a soft ask. Conversational.',
    'cold-call': 'Write a complete cold call script with these labeled sections:\n[OPENING - 10 sec]: Hook/pattern interrupt\n[VALUE STATEMENT - 20 sec]: What you do and why it matters to them\n[QUALIFYING QUESTIONS]: 3 questions to uncover pain\n[OBJECTION HANDLERS]: Responses to "not interested", "send an email", "no budget"\n[CLOSE]: Next step ask'
  };

  const toneGuides = {
    professional: 'Formal and business-appropriate. Emphasize ROI, outcomes, and efficiency. Use proper grammar.',
    casual: 'Friendly and conversational. Use contractions, "you/I", avoid buzzwords. Like texting a business contact.',
    direct: 'No fluff. Lead immediately with value. Short sentences. Every word earns its place.',
    consultative: 'Position as a trusted advisor. Lead with questions and curiosity. Show you understand their industry deeply.'
  };

  try {
    const response = await client.messages.create({
      model: 'claude-opus-4-6',
      max_tokens: 1024,
      messages: [{
        role: 'user',
        content: `Write a highly personalized ${channel} outreach message for this lead.

LEAD PROFILE:
Company/Person: ${lead.name}
Type: ${lead.type}
Location: ${lead.location}
What they do: ${lead.description}
Qualification notes: ${lead.notes}
Industry tags: ${(lead.tags || []).join(', ')}
Lead score: ${lead.score}/100

INSTRUCTIONS:
${channelGuides[channel] || channelGuides.email}

TONE: ${toneGuides[tone] || toneGuides.professional}

Make it highly specific to ${lead.name}'s situation. Reference their location (${lead.location}), their industry, and pain points from the qualification notes. Avoid generic platitudes.

Return ONLY the message — no explanations, no meta-commentary.`
      }]
    });

    const text = response.content.find(b => b.type === 'text')?.text || '';
    res.json({ message: text });

  } catch (error) {
    console.error('Outreach draft error:', error);
    res.status(500).json({ error: error.message || 'Failed to draft message.' });
  }
});

// ─── HEALTH CHECK ────────────────────────────────────────────────────────────

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    model: 'claude-opus-4-6',
    apiKey: process.env.ANTHROPIC_API_KEY ? 'configured' : 'missing'
  });
});

// ─── START ───────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\n⚡ LeadForge AI server running on http://localhost:${PORT}`);
  console.log(`   API Key: ${process.env.ANTHROPIC_API_KEY ? '✓ configured' : '✗ MISSING — set ANTHROPIC_API_KEY'}`);
  console.log(`   Model: claude-opus-4-6 with web_search\n`);
});
