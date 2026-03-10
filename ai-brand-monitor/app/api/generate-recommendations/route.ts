import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateRecommendations } from '@/lib/ai-engine'

export async function POST(req: NextRequest) {
  try {
    const { brandId } = await req.json()
    if (!brandId) return NextResponse.json({ error: 'Missing brandId' }, { status: 400 })

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const [{ data: brand }, { data: analytics }, { data: competitors }] = await Promise.all([
      supabase.from('brands').select('*').eq('id', brandId).single(),
      supabase.from('analytics').select('brand_mentions, visibility_score').eq('brand_id', brandId).order('date', { ascending: false }).limit(7),
      supabase.from('competitors').select('name').eq('brand_id', brandId).order('mentions', { ascending: false }).limit(5),
    ])

    if (!brand) return NextResponse.json({ error: 'Brand not found' }, { status: 404 })

    const totalMentions = (analytics || []).reduce((s, a) => s + a.brand_mentions, 0)
    const avgVisibility = analytics && analytics.length > 0
      ? analytics.reduce((s, a) => s + a.visibility_score, 0) / analytics.length
      : 0
    const topCompetitors = (competitors || []).map(c => c.name)

    const recs = await generateRecommendations(
      brand.company_name,
      totalMentions,
      Math.round(avgVisibility),
      topCompetitors
    )

    if (recs.length === 0) {
      return NextResponse.json({ success: false, error: 'No recommendations generated' })
    }

    // Delete old recommendations and insert new
    await supabase.from('recommendations').delete().eq('brand_id', brandId).eq('user_id', user.id)

    const toInsert = recs.map((rec, i) => ({
      brand_id: brandId,
      user_id: user.id,
      title: rec.title,
      description: rec.description,
      category: rec.category,
      priority: rec.priority as 'high' | 'medium' | 'low',
      read_time: `${5 + i * 3} min read`,
      rating: parseFloat((4 + Math.random()).toFixed(1)),
      detail_content: rec.detail,
    }))

    const { data: inserted } = await supabase.from('recommendations').insert(toInsert).select()

    return NextResponse.json({ success: true, recommendations: inserted })
  } catch (err) {
    console.error('Generate recommendations error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
