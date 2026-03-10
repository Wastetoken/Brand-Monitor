'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Recommendation, Brand } from '@/types'
import { priorityColor } from '@/lib/utils'
import { Lightbulb, Sparkles, RefreshCw, ChevronDown, ChevronUp, Loader2 } from 'lucide-react'

export default function RecommendationsPage() {
  const supabase = createClient()
  const [brand, setBrand] = useState<Brand | null>(null)
  const [recommendations, setRecommendations] = useState<Recommendation[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const brandId = localStorage.getItem('selectedBrandId')
    const brandQ = brandId
      ? supabase.from('brands').select('*').eq('id', brandId).single()
      : supabase.from('brands').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(1).single()

    const { data: brandData } = await brandQ
    setBrand(brandData)
    if (!brandData) { setLoading(false); return }

    const { data } = await supabase
      .from('recommendations')
      .select('*')
      .eq('brand_id', brandData.id)
      .order('priority', { ascending: false })

    setRecommendations(data || [])
    setLoading(false)
  }

  async function generateRecommendations() {
    if (!brand) return
    setGenerating(true)

    try {
      const res = await fetch('/api/generate-recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brandId: brand.id }),
      })

      if (res.ok) {
        await load()
      }
    } catch (err) {
      console.error('Failed to generate recommendations:', err)
    }

    setGenerating(false)
  }

  async function deleteRecommendation(id: string) {
    await supabase.from('recommendations').delete().eq('id', id)
    setRecommendations(prev => prev.filter(r => r.id !== id))
  }

  const grouped = {
    high: recommendations.filter(r => r.priority === 'high'),
    medium: recommendations.filter(r => r.priority === 'medium'),
    low: recommendations.filter(r => r.priority === 'low'),
  }

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <RefreshCw className="animate-spin" size={20} style={{ color: 'var(--accent)' }} />
    </div>
  )

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between fade-in">
        <div>
          <h1 className="text-2xl font-bold" style={{ letterSpacing: '-0.03em' }}>AI Insights</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '2px' }}>
            Personalized recommendations for {brand?.company_name}
          </p>
        </div>
        <button
          onClick={generateRecommendations}
          disabled={generating}
          className="btn-primary flex items-center gap-2 text-sm disabled:opacity-60"
        >
          {generating
            ? <><Loader2 size={14} className="animate-spin" /> Generating...</>
            : <><Sparkles size={14} /> Generate AI Insights</>}
        </button>
      </div>

      {recommendations.length === 0 ? (
        <div className="card p-12 text-center fade-in"
          style={{ background: 'linear-gradient(135deg, rgba(0,229,255,0.04), rgba(124,58,237,0.04))', border: '1px solid var(--border-bright)' }}>
          <Lightbulb size={48} className="mx-auto mb-4" style={{ color: 'var(--accent)' }} />
          <h3 className="text-lg font-bold mb-2">No insights yet</h3>
          <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
            Process some queries first, then generate AI-powered recommendations to improve your brand visibility
          </p>
          <button onClick={generateRecommendations} disabled={generating} className="btn-primary flex items-center gap-2 mx-auto">
            <Sparkles size={14} /> Generate Insights
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {(['high', 'medium', 'low'] as const).map(priority => {
            const recs = grouped[priority]
            if (recs.length === 0) return null

            return (
              <div key={priority} className="fade-in">
                <div className="flex items-center gap-2 mb-3">
                  <span className={`badge ${priorityColor(priority)}`}>{priority} priority</span>
                  <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{recs.length} recommendation{recs.length > 1 ? 's' : ''}</span>
                </div>
                <div className="space-y-3">
                  {recs.map(rec => (
                    <div key={rec.id} className="card overflow-hidden hover:border-accent/20 transition-colors">
                      <div
                        className="flex items-center gap-4 p-5 cursor-pointer"
                        onClick={() => setExpanded(expanded === rec.id ? null : rec.id)}
                      >
                        <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                          style={{ background: priority === 'high' ? 'rgba(244,63,94,0.1)' : priority === 'medium' ? 'rgba(245,158,11,0.1)' : 'rgba(16,185,129,0.1)' }}>
                          <Lightbulb size={18} style={{ color: priority === 'high' ? 'var(--red)' : priority === 'medium' ? 'var(--amber)' : 'var(--green)' }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="text-sm font-semibold">{rec.title}</h3>
                          </div>
                          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{rec.description}</p>
                          <div className="flex items-center gap-3 mt-2">
                            {rec.category && (
                              <span className="text-xs font-medium" style={{ color: 'var(--accent)' }}>{rec.category}</span>
                            )}
                            {rec.read_time && (
                              <span className="text-xs" style={{ color: 'var(--text-dim)' }}>· {rec.read_time}</span>
                            )}
                            {rec.rating && (
                              <span className="text-xs" style={{ color: 'var(--amber)' }}>★ {rec.rating}</span>
                            )}
                          </div>
                        </div>
                        <button className="p-1 flex-shrink-0">
                          {expanded === rec.id
                            ? <ChevronUp size={16} style={{ color: 'var(--text-secondary)' }} />
                            : <ChevronDown size={16} style={{ color: 'var(--text-secondary)' }} />}
                        </button>
                      </div>

                      {expanded === rec.id && rec.detail_content && (
                        <div className="px-5 pb-5" style={{ borderTop: '1px solid var(--border)' }}>
                          <p className="text-sm mt-4" style={{ color: 'var(--text-secondary)', lineHeight: '1.7' }}>
                            {rec.detail_content}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
