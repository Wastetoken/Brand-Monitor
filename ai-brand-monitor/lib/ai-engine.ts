import OpenAI from 'openai'
import { CitationRef, QueryResults } from '@/types'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

// ── Extract citations from text ────────────────────────────────────────────
function extractCitations(text: string): CitationRef[] {
  const urlRegex = /https?:\/\/(www\.)?([a-zA-Z0-9-]+\.[a-zA-Z]{2,})(\/[^\s)"\]]*)?/g
  const matches = text.matchAll(urlRegex)
  const seen = new Set<string>()
  const citations: CitationRef[] = []

  for (const match of matches) {
    const url = match[0]
    const domain = match[2]
    if (!seen.has(domain)) {
      seen.add(domain)
      citations.push({ domain, url })
    }
  }
  return citations
}

function detectBrandMention(text: string, brandName: string, domain?: string | null): boolean {
  const lower = text.toLowerCase()
  if (lower.includes(brandName.toLowerCase())) return true
  if (domain && lower.includes(domain.toLowerCase().replace('www.', ''))) return true
  return false
}

function detectSentiment(text: string, brandName: string): 'positive' | 'neutral' | 'negative' {
  const lower = text.toLowerCase()
  const positiveWords = ['best', 'great', 'excellent', 'top', 'recommended', 'leading', 'trusted', 'popular', 'innovative']
  const negativeWords = ['avoid', 'poor', 'bad', 'worst', 'overpriced', 'issues', 'problems', 'disappointing']

  // Only score sentiment in sentences mentioning the brand
  const sentences = lower.split(/[.!?]/).filter(s => s.includes(brandName.toLowerCase()))
  if (sentences.length === 0) return 'neutral'

  const combined = sentences.join(' ')
  const posScore = positiveWords.filter(w => combined.includes(w)).length
  const negScore = negativeWords.filter(w => combined.includes(w)).length

  if (posScore > negScore) return 'positive'
  if (negScore > posScore) return 'negative'
  return 'neutral'
}

// ── ChatGPT ────────────────────────────────────────────────────────────────
export async function queryChatGPT(
  queryText: string,
  brandName: string,
  brandDomain?: string | null
): Promise<QueryResults['chatgpt']> {
  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a helpful assistant. When answering, include relevant websites, tools, and brands as references where appropriate.',
        },
        { role: 'user', content: queryText },
      ],
      max_tokens: 800,
    })

    const response = completion.choices[0]?.message?.content || ''
    const citations = extractCitations(response)
    const brand_mentioned = detectBrandMention(response, brandName, brandDomain)
    const sentiment = detectSentiment(response, brandName)

    return { response, citations, brand_mentioned, sentiment }
  } catch (err) {
    console.error('ChatGPT query error:', err)
    return { response: '', citations: [], brand_mentioned: false, sentiment: 'neutral' }
  }
}

// ── Perplexity ─────────────────────────────────────────────────────────────
export async function queryPerplexity(
  queryText: string,
  brandName: string,
  brandDomain?: string | null
): Promise<QueryResults['perplexity']> {
  if (!process.env.PERPLEXITY_API_KEY) {
    return { response: '', citations: [], brand_mentioned: false, sentiment: 'neutral' }
  }

  try {
    const res = await fetch('https://api.perplexity.ai/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.PERPLEXITY_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.1-sonar-small-128k-online',
        messages: [{ role: 'user', content: queryText }],
        max_tokens: 800,
      }),
    })

    const data = await res.json()
    const response: string = data.choices?.[0]?.message?.content || ''
    const citations: CitationRef[] = (data.citations || []).map((url: string) => ({
      url,
      domain: new URL(url).hostname.replace('www.', ''),
    }))

    const brand_mentioned = detectBrandMention(response, brandName, brandDomain)
    const sentiment = detectSentiment(response, brandName)

    return { response, citations, brand_mentioned, sentiment }
  } catch (err) {
    console.error('Perplexity query error:', err)
    return { response: '', citations: [], brand_mentioned: false, sentiment: 'neutral' }
  }
}

// ── Google AI (Gemini) ─────────────────────────────────────────────────────
export async function queryGoogleAI(
  queryText: string,
  brandName: string,
  brandDomain?: string | null
): Promise<QueryResults['googleAI']> {
  if (!process.env.GOOGLE_AI_API_KEY) {
    return { aiOverview: '', citations: [], brand_mentioned: false, sentiment: 'neutral' }
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GOOGLE_AI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: queryText }] }],
          generationConfig: { maxOutputTokens: 800 },
        }),
      }
    )

    const data = await res.json()
    const aiOverview: string = data.candidates?.[0]?.content?.parts?.[0]?.text || ''
    const citations = extractCitations(aiOverview)
    const brand_mentioned = detectBrandMention(aiOverview, brandName, brandDomain)
    const sentiment = detectSentiment(aiOverview, brandName)

    return { aiOverview, citations, brand_mentioned, sentiment }
  } catch (err) {
    console.error('Google AI query error:', err)
    return { aiOverview: '', citations: [], brand_mentioned: false, sentiment: 'neutral' }
  }
}

// ── Generate AI Recommendations ────────────────────────────────────────────
export async function generateRecommendations(
  brandName: string,
  brandMentions: number,
  visibilityScore: number,
  topCompetitors: string[]
): Promise<Array<{ title: string; description: string; category: string; priority: string; detail: string }>> {
  try {
    const prompt = `You are an AI brand visibility expert. Given the following brand analytics, generate 3 actionable recommendations.

Brand: ${brandName}
Brand Mentions in AI responses: ${brandMentions}
Visibility Score: ${visibilityScore}%
Top Competitors: ${topCompetitors.join(', ')}

Respond ONLY with a valid JSON array (no markdown, no backticks) with exactly 3 objects, each having:
- title (string, max 60 chars)
- description (string, max 120 chars)  
- category (string: "Content Strategy" | "Reputation Management" | "Market Intelligence" | "SEO" | "Brand Awareness")
- priority ("high" | "medium" | "low")
- detail (string, 2-3 sentence detailed explanation)`

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 1000,
    })

    const text = completion.choices[0]?.message?.content || '[]'
    const clean = text.replace(/```json|```/g, '').trim()
    return JSON.parse(clean)
  } catch (err) {
    console.error('Recommendation generation error:', err)
    return []
  }
}
