'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Analytics, Brand } from '@/types'
import { formatNumber, formatPercent } from '@/lib/utils'
import { Zap, RefreshCw, Calendar } from 'lucide-react'
import {
  ResponsiveContainer, LineChart, Line, AreaChart, Area,
  XAxis, YAxis, Tooltip, CartesianGrid, Legend, RadarChart,
  Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis
} from 'recharts'
import { format, parseISO, subDays } from 'date-fns'

const RANGES = [
  { label: '7D', days: 7 },
  { label: '14D', days: 14 },
  { label: '30D', days: 30 },
  { label: 'All', days: 999 },
]

export default function AnalyticsPage() {
  const supabase = createClient()
  const [brand, setBrand] = useState<Brand | null>(null)
  const [analytics, setAnalytics] = useState<Analytics[]>([])
  const [loading, setLoading] = useState(true)
  const [range, setRange] = useState(30)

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
      .from('analytics')
      .select('*')
      .eq('brand_id', brandData.id)
      .order('date', { ascending: true })

    setAnalytics(data || [])
    setLoading(false)
  }

  const cutoff = subDays(new Date(), range)
  const filtered = range === 999 ? analytics : analytics.filter(a => parseISO(a.date) >= cutoff)

  const chartData = filtered.map(a => ({
    date: format(parseISO(a.date), 'MMM d'),
    mentions: a.brand_mentions,
    citations: a.total_citations,
    visibility: a.visibility_score,
    sentiment: a.sentiment_score,
    chatgpt: a.chatgpt_mentions,
    google: a.googleai_mentions,
    perplexity: a.perplexity_mentions,
    queries: a.queries_processed,
  }))

  const totals = filtered.reduce((acc, a) => ({
    mentions: acc.mentions + a.brand_mentions,
    citations: acc.citations + a.total_citations,
    queries: acc.queries + a.queries_processed,
    chatgpt: acc.chatgpt + a.chatgpt_mentions,
    google: acc.google + a.googleai_mentions,
    perplexity: acc.perplexity + a.perplexity_mentions,
  }), { mentions: 0, citations: 0, queries: 0, chatgpt: 0, google: 0, perplexity: 0 })

  const avgVisibility = filtered.length > 0
    ? filtered.reduce((s, a) => s + a.visibility_score, 0) / filtered.length
    : 0

  const avgSentiment = filtered.length > 0
    ? filtered.reduce((s, a) => s + a.sentiment_score, 0) / filtered.length
    : 0

  const radarData = [
    { subject: 'ChatGPT', value: totals.chatgpt },
    { subject: 'Google AI', value: totals.google },
    { subject: 'Perplexity', value: totals.perplexity },
    { subject: 'Citations', value: totals.citations },
    { subject: 'Visibility', value: Math.round(avgVisibility) },
    { subject: 'Sentiment', value: Math.round(avgSentiment * 10) },
  ]

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <RefreshCw className="animate-spin" size={20} style={{ color: 'var(--accent)' }} />
    </div>
  )

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between fade-in">
        <div>
          <h1 className="text-2xl font-bold" style={{ letterSpacing: '-0.03em' }}>Analytics</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '2px' }}>
            Deep dive into {brand?.company_name}'s AI presence
          </p>
        </div>
        <div className="flex items-center gap-1">
          {RANGES.map(r => (
            <button
              key={r.label}
              onClick={() => setRange(r.days)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
              style={{
                background: range === r.days ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                color: range === r.days ? 'var(--accent)' : 'var(--text-secondary)',
                border: `1px solid ${range === r.days ? 'var(--accent)' : 'var(--border)'}`,
              }}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 fade-in">
        {[
          { label: 'Mentions', value: formatNumber(totals.mentions), color: 'var(--accent)' },
          { label: 'Citations', value: formatNumber(totals.citations), color: '#7C3AED' },
          { label: 'Queries', value: formatNumber(totals.queries), color: '#10B981' },
          { label: 'Avg Visibility', value: formatPercent(avgVisibility), color: '#F59E0B' },
          { label: 'Avg Sentiment', value: `${avgSentiment.toFixed(1)}/10`, color: '#3B82F6' },
          { label: 'Days Tracked', value: filtered.length.toString(), color: '#EC4899' },
        ].map(s => (
          <div key={s.label} className="card p-4">
            <div className="stat-number text-xl font-bold mb-1" style={{ color: s.color }}>{s.value}</div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {analytics.length === 0 ? (
        <div className="card p-12 text-center fade-in">
          <Zap size={40} className="mx-auto mb-4" style={{ color: 'var(--text-dim)' }} />
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            No analytics data yet. Process queries to generate insights.
          </p>
        </div>
      ) : (
        <>
          {/* Main trend chart */}
          <div className="card p-5 fade-in">
            <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-secondary)' }}>
              BRAND PRESENCE TREND
            </h3>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="mentionsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="citationsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#7C3AED" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" tick={{ fill: 'var(--text-dim)', fontSize: 11 }} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text-dim)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Area type="monotone" dataKey="mentions" stroke="var(--accent)" fill="url(#mentionsGrad)" strokeWidth={2} name="Mentions" />
                <Area type="monotone" dataKey="citations" stroke="#7C3AED" fill="url(#citationsGrad)" strokeWidth={2} name="Citations" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Provider + Radar */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 fade-in">
            {/* Provider trend */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-secondary)' }}>
                MENTIONS BY PROVIDER
              </h3>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="date" tick={{ fill: 'var(--text-dim)', fontSize: 10 }} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--text-dim)', fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="chatgpt" stroke="#10B981" strokeWidth={2} dot={false} name="ChatGPT" />
                  <Line type="monotone" dataKey="google" stroke="#3B82F6" strokeWidth={2} dot={false} name="Google AI" />
                  <Line type="monotone" dataKey="perplexity" stroke="#8B5CF6" strokeWidth={2} dot={false} name="Perplexity" />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Radar */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-secondary)' }}>
                PERFORMANCE RADAR
              </h3>
              <ResponsiveContainer width="100%" height={220}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="var(--border)" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                  <PolarRadiusAxis tick={{ fill: 'var(--text-dim)', fontSize: 9 }} />
                  <Radar name={brand?.company_name} dataKey="value" stroke="var(--accent)" fill="var(--accent)" fillOpacity={0.15} strokeWidth={2} />
                  <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Visibility & Sentiment */}
          <div className="card p-5 fade-in">
            <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-secondary)' }}>
              VISIBILITY & SENTIMENT OVER TIME
            </h3>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" tick={{ fill: 'var(--text-dim)', fontSize: 11 }} tickLine={false} />
                <YAxis yAxisId="left" tick={{ fill: 'var(--text-dim)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 10]} tick={{ fill: 'var(--text-dim)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line yAxisId="left" type="monotone" dataKey="visibility" stroke="#F59E0B" strokeWidth={2} dot={false} name="Visibility %" />
                <Line yAxisId="right" type="monotone" dataKey="sentiment" stroke="#10B981" strokeWidth={2} dot={false} name="Sentiment /10" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  )
}
