'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Brand, Analytics, Recommendation } from '@/types'
import { formatNumber, priorityColor, providerColor, providerLabel } from '@/lib/utils'
import {
  TrendingUp, TrendingDown, Minus, Eye, MessageSquare,
  Globe, Zap, ArrowRight, Lightbulb, RefreshCw
} from 'lucide-react'
import Link from 'next/link'
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  Tooltip, CartesianGrid, BarChart, Bar
} from 'recharts'
import { format, parseISO } from 'date-fns'

export default function DashboardPage() {
  const supabase = createClient()
  const [brand, setBrand] = useState<Brand | null>(null)
  const [analytics, setAnalytics] = useState<Analytics[]>([])
  const [recommendations, setRecommendations] = useState<Recommendation[]>([])
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({
    totalMentions: 0,
    totalCitations: 0,
    visibilityScore: 0,
    sentimentScore: 0,
    queriesProcessed: 0,
    competitorCount: 0,
    mentionChange: 0,
    citationChange: 0,
  })

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const brandId = localStorage.getItem('selectedBrandId')

    // Get brand
    const brandQuery = brandId
      ? supabase.from('brands').select('*').eq('id', brandId).single()
      : supabase.from('brands').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(1).single()

    const { data: brandData } = await brandQuery
    setBrand(brandData)
    if (!brandData) { setLoading(false); return }

    // Get analytics (last 30 days)
    const { data: analyticsData } = await supabase
      .from('analytics')
      .select('*')
      .eq('brand_id', brandData.id)
      .order('date', { ascending: true })
      .limit(30)

    setAnalytics(analyticsData || [])

    // Get recommendations
    const { data: recs } = await supabase
      .from('recommendations')
      .select('*')
      .eq('brand_id', brandData.id)
      .order('priority', { ascending: false })
      .limit(3)

    setRecommendations(recs || [])

    // Calculate stats
    if (analyticsData && analyticsData.length > 0) {
      const latest = analyticsData[analyticsData.length - 1]
      const prev = analyticsData.length > 1 ? analyticsData[analyticsData.length - 2] : null

      const totalMentions = analyticsData.reduce((s, a) => s + a.brand_mentions, 0)
      const totalCitations = analyticsData.reduce((s, a) => s + a.total_citations, 0)
      const mentionChange = prev ? latest.brand_mentions - prev.brand_mentions : 0
      const citationChange = prev ? latest.total_citations - prev.total_citations : 0

      setStats({
        totalMentions,
        totalCitations,
        visibilityScore: latest.visibility_score,
        sentimentScore: latest.sentiment_score,
        queriesProcessed: analyticsData.reduce((s, a) => s + a.queries_processed, 0),
        competitorCount: 0,
        mentionChange,
        citationChange,
      })
    }

    setLoading(false)
  }

  const providerChartData = analytics.slice(-7).map(a => ({
    date: format(parseISO(a.date), 'MMM d'),
    ChatGPT: a.chatgpt_mentions,
    Google: a.googleai_mentions,
    Perplexity: a.perplexity_mentions,
  }))

  const trendData = analytics.map(a => ({
    date: format(parseISO(a.date), 'MMM d'),
    mentions: a.brand_mentions,
    citations: a.total_citations,
  }))

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <RefreshCw className="animate-spin" size={20} style={{ color: 'var(--accent)' }} />
    </div>
  )

  if (!brand) return (
    <div className="p-8 text-center">
      <Globe size={48} className="mx-auto mb-4" style={{ color: 'var(--text-dim)' }} />
      <h2 className="text-xl font-bold mb-2">No brand found</h2>
      <p style={{ color: 'var(--text-secondary)' }} className="mb-6">Add your first brand to start tracking.</p>
      <Link href="/dashboard/brands/new" className="btn-primary">Add Brand</Link>
    </div>
  )

  const statCards = [
    {
      label: 'Brand Mentions', value: formatNumber(stats.totalMentions),
      change: stats.mentionChange, icon: MessageSquare, color: 'var(--accent)',
    },
    {
      label: 'Total Citations', value: formatNumber(stats.totalCitations),
      change: stats.citationChange, icon: Globe, color: '#7C3AED',
    },
    {
      label: 'Visibility Score', value: `${stats.visibilityScore}%`,
      change: 0, icon: Eye, color: '#10B981',
    },
    {
      label: 'Queries Processed', value: formatNumber(stats.queriesProcessed),
      change: 0, icon: Zap, color: '#F59E0B',
    },
  ]

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between fade-in">
        <div>
          <h1 className="text-2xl font-bold" style={{ letterSpacing: '-0.03em' }}>
            {brand.company_name}
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '2px' }}>
            {brand.domain || 'No domain set'} · Monitoring dashboard
          </p>
        </div>
        <Link href="/dashboard/queries" className="btn-primary flex items-center gap-2 text-sm">
          <Zap size={14} /> Run Queries
        </Link>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, i) => (
          <div key={card.label} className={`card p-5 fade-in fade-in-delay-${i + 1}`}>
            <div className="flex items-start justify-between mb-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center"
                style={{ background: `${card.color}18` }}>
                <card.icon size={18} style={{ color: card.color }} />
              </div>
              {card.change !== 0 && (
                <div className="flex items-center gap-1 text-xs"
                  style={{ color: card.change > 0 ? 'var(--green)' : 'var(--red)' }}>
                  {card.change > 0
                    ? <TrendingUp size={12} />
                    : card.change < 0 ? <TrendingDown size={12} /> : <Minus size={12} />}
                  {Math.abs(card.change)}
                </div>
              )}
            </div>
            <div className="stat-number text-2xl font-bold mb-1">{card.value}</div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{card.label}</div>
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Mentions trend */}
        <div className="card p-5 fade-in">
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-secondary)' }}>
            MENTIONS OVER TIME
          </h3>
          {trendData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" tick={{ fill: 'var(--text-dim)', fontSize: 11 }} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text-dim)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }}
                  labelStyle={{ color: 'var(--text-secondary)' }}
                />
                <Line type="monotone" dataKey="mentions" stroke="var(--accent)" strokeWidth={2} dot={false} name="Mentions" />
                <Line type="monotone" dataKey="citations" stroke="#7C3AED" strokeWidth={2} dot={false} name="Citations" />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-sm" style={{ color: 'var(--text-dim)' }}>
              No data yet — process some queries first
            </div>
          )}
        </div>

        {/* Provider breakdown */}
        <div className="card p-5 fade-in">
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-secondary)' }}>
            MENTIONS BY PROVIDER (LAST 7 DAYS)
          </h3>
          {providerChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={providerChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" tick={{ fill: 'var(--text-dim)', fontSize: 11 }} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text-dim)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }}
                  labelStyle={{ color: 'var(--text-secondary)' }}
                />
                <Bar dataKey="ChatGPT" fill="#10B981" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Google" fill="#3B82F6" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Perplexity" fill="#8B5CF6" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-sm" style={{ color: 'var(--text-dim)' }}>
              No data yet — process some queries first
            </div>
          )}
        </div>
      </div>

      {/* Recommendations */}
      {recommendations.length > 0 && (
        <div className="card p-5 fade-in">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Lightbulb size={16} style={{ color: 'var(--accent)' }} />
              <h3 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                AI INSIGHTS
              </h3>
            </div>
            <Link href="/dashboard/recommendations" className="text-xs flex items-center gap-1"
              style={{ color: 'var(--accent)' }}>
              View all <ArrowRight size={12} />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {recommendations.map(rec => (
              <div key={rec.id} className="card-elevated p-4 hover:border-accent/30 transition-colors">
                <div className="flex items-center justify-between mb-2">
                  <span className={`badge ${priorityColor(rec.priority)}`}>{rec.priority}</span>
                  <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{rec.read_time}</span>
                </div>
                <h4 className="text-sm font-semibold mb-1 line-clamp-2">{rec.title}</h4>
                <p className="text-xs line-clamp-2" style={{ color: 'var(--text-secondary)' }}>{rec.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick actions */}
      {analytics.length === 0 && (
        <div className="card p-8 text-center fade-in"
          style={{ background: 'linear-gradient(135deg, rgba(0,229,255,0.05), rgba(124,58,237,0.05))', border: '1px solid var(--border-bright)' }}>
          <Zap size={40} className="mx-auto mb-4" style={{ color: 'var(--accent)' }} />
          <h3 className="text-lg font-bold mb-2">Start tracking your brand</h3>
          <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
            Add queries to see how your brand is mentioned across ChatGPT, Perplexity, and Google AI
          </p>
          <Link href="/dashboard/queries" className="btn-primary">
            Add Your First Query →
          </Link>
        </div>
      )}
    </div>
  )
}
