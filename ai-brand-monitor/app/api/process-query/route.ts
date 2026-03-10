import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { queryChatGPT, queryPerplexity, queryGoogleAI } from '@/lib/ai-engine'

export async function POST(req: NextRequest) {
  try {
    const { queryId, brandId } = await req.json()
    if (!queryId || !brandId) {
      return NextResponse.json({ error: 'Missing queryId or brandId' }, { status: 400 })
    }

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    // Fetch query and brand
    const [{ data: query }, { data: brand }] = await Promise.all([
      supabase.from('queries').select('*').eq('id', queryId).single(),
      supabase.from('brands').select('*').eq('id', brandId).single(),
    ])

    if (!query || !brand) {
      return NextResponse.json({ error: 'Query or brand not found' }, { status: 404 })
    }

    // Run all providers in parallel
    const [chatgptResult, perplexityResult, googleAIResult] = await Promise.all([
      queryChatGPT(query.query_text, brand.company_name, brand.domain),
      queryPerplexity(query.query_text, brand.company_name, brand.domain),
      queryGoogleAI(query.query_text, brand.company_name, brand.domain),
    ])

    const results = {
      chatgpt: chatgptResult,
      perplexity: perplexityResult,
      googleAI: googleAIResult,
    }

    // Update query
    const { data: updatedQuery } = await supabase
      .from('queries')
      .update({
        status: 'completed',
        results,
        processed_at: new Date().toISOString(),
      })
      .eq('id', queryId)
      .select()
      .single()

    // Save citations
    const citationsToInsert = []

    for (const [provider, result] of Object.entries(results)) {
      if (!result) continue
      const citations = (result as any).citations || []
      const brandMentioned = (result as any).brand_mentioned || false
      const sentiment = (result as any).sentiment || 'neutral'

      for (const cite of citations) {
        citationsToInsert.push({
          brand_id: brandId,
          query_id: queryId,
          user_id: user.id,
          provider,
          domain: cite.domain || null,
          url: cite.url || null,
          title: cite.title || null,
          is_brand_mention: cite.domain
            ? brand.domain?.includes(cite.domain) || cite.domain.includes(brand.company_name.toLowerCase().replace(/\s+/g, ''))
            : false,
          is_domain_citation: !!cite.domain,
          sentiment,
          recorded_at: new Date().toISOString(),
        })
      }

      // If brand was mentioned, save a brand mention citation too
      if (brandMentioned) {
        citationsToInsert.push({
          brand_id: brandId,
          query_id: queryId,
          user_id: user.id,
          provider,
          domain: brand.domain,
          url: null,
          title: brand.company_name,
          is_brand_mention: true,
          is_domain_citation: false,
          sentiment,
          recorded_at: new Date().toISOString(),
        })
      }
    }

    if (citationsToInsert.length > 0) {
      await supabase.from('citations').insert(citationsToInsert)
    }

    // Upsert analytics for today
    const today = new Date().toISOString().split('T')[0]
    const brandMentions =
      (chatgptResult?.brand_mentioned ? 1 : 0) +
      (perplexityResult?.brand_mentioned ? 1 : 0) +
      (googleAIResult?.brand_mentioned ? 1 : 0)

    const { data: existing } = await supabase
      .from('analytics')
      .select('*')
      .eq('brand_id', brandId)
      .eq('date', today)
      .maybeSingle()

    if (existing) {
      await supabase.from('analytics').update({
        brand_mentions: existing.brand_mentions + brandMentions,
        total_citations: existing.total_citations + citationsToInsert.length,
        chatgpt_mentions: existing.chatgpt_mentions + (chatgptResult?.brand_mentioned ? 1 : 0),
        googleai_mentions: existing.googleai_mentions + (googleAIResult?.brand_mentioned ? 1 : 0),
        perplexity_mentions: existing.perplexity_mentions + (perplexityResult?.brand_mentioned ? 1 : 0),
        queries_processed: existing.queries_processed + 1,
      }).eq('id', existing.id)
    } else {
      await supabase.from('analytics').insert({
        brand_id: brandId,
        user_id: user.id,
        date: today,
        brand_mentions: brandMentions,
        total_citations: citationsToInsert.length,
        domain_citations: citationsToInsert.filter(c => c.is_domain_citation).length,
        visibility_score: brandMentions > 0 ? Math.min(100, brandMentions * 33) : 0,
        sentiment_score: 5,
        chatgpt_mentions: chatgptResult?.brand_mentioned ? 1 : 0,
        googleai_mentions: googleAIResult?.brand_mentioned ? 1 : 0,
        perplexity_mentions: perplexityResult?.brand_mentioned ? 1 : 0,
        queries_processed: 1,
      })
    }

    // Update competitor stats if any competitor is mentioned
    const competitors = brand.competitors || []
    for (const competitorName of competitors) {
      const allResponses = [
        chatgptResult?.response || '',
        perplexityResult?.response || '',
        (googleAIResult as any)?.aiOverview || '',
      ]
      const mentionCount = allResponses.filter(r =>
        r.toLowerCase().includes(competitorName.toLowerCase())
      ).length

      if (mentionCount > 0) {
        const { data: compRecord } = await supabase
          .from('competitors')
          .select('*')
          .eq('brand_id', brandId)
          .eq('name', competitorName)
          .maybeSingle()

        if (compRecord) {
          await supabase.from('competitors').update({
            mentions: compRecord.mentions + mentionCount,
            last_updated: new Date().toISOString(),
          }).eq('id', compRecord.id)
        } else {
          await supabase.from('competitors').insert({
            brand_id: brandId,
            user_id: user.id,
            name: competitorName,
            domain: null,
            mentions: mentionCount,
            visibility_score: Math.min(100, mentionCount * 33),
            top_provider: chatgptResult?.brand_mentioned ? 'chatgpt' : 'perplexity',
          })
        }
      }
    }

    return NextResponse.json({ success: true, query: updatedQuery })
  } catch (err) {
    console.error('Process query error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
