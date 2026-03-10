'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Citation, Brand } from '@/types'
import { formatNumber, providerColor, providerLabel } from '@/lib/utils'
import { Globe, ExternalLink, RefreshCw, TrendingUp } from 'lucide-react'
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts'

export default function CitationsPage() {
  const supabase = createClient()
  const [brand, setBrand] = useState<Brand | null>(null)
  const [citations, setCitations] = useState<Citation[]>([])
  const [loading, setLoading] = useState(true)
  const [filterProvider, setFilterProvider] = useState('all')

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
      .from('citations')
      .select('*')
      .eq('brand_id', brandData.id)
      .order('recorded_at', { ascending: false })

    setCitations(data || [])
    setLoading(false)
  }

  const filtered = filterProvider === 'all' ? citations : citations.filter(c => c.provider === filterProvider)

  const providerCounts = ['chatgpt', 'googleAI', 'perplexity'].map(p => ({
    name: providerLabel(p),
    value: citations.filter(c => c.provider === p).length,
    color: providerColor(p),
  }))

  // Top domains
  const domainCounts: Record<string, number> = {}
  citations.forEach(c => {
    if (c.domain) domainCounts[c.domain] = (domainCounts[c.domain] || 0) + 1
  })
  const topDomains = Object.entries(domainCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([domain, count]) => ({ domain, count }))

  const brandMentions = citations.filter(c => c.is_brand_mention).length
  const domainCitations = citations.filter(c => c.is_domain_citation).length
  const uniqueDomains = new Set(citations.map(c => c.domain).filter(Boolean)).size

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <RefreshCw className="animate-spin" size={20} style={{ color: 'var(--accent)' }} />
    </div>
  )

  return (
    <div className="p-6 space-y-6">
      <div className="fade-in">
        <h1 className="text-2xl font-bold" style={{ letterSpacing: '-0.03em' }}>Citations</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '2px' }}>
          {formatNumber(citations.length)} total citations tracked for {brand?.company_name}
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 fade-in">
        {[
          { label: 'Total Citations', value: formatNumber(citations.length), color: 'var(--accent)' },
          { label: 'Brand Mentions', value: formatNumber(brandMentions), color: '#7C3AED' },
          { label: 'Domain Citations', value: formatNumber(domainCitations), color: '#10B981' },
          { label: 'Unique Domains', value: formatNumber(uniqueDomains), color: '#F59E0B' },
        ].map(stat => (
          <div key={stat.label} className="card p-4">
            <div className="stat-number text-2xl font-bold mb-1" style={{ color: stat.color }}>{stat.value}</div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 fade-in">
        {/* Provider breakdown pie */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-secondary)' }}>
            CITATIONS BY PROVIDER
          </h3>
          {citations.length > 0 ? (
            <div className="flex items-center gap-6">
              <ResponsiveContainer width={180} height={180}>
                <PieChart>
                  <Pie data={providerCounts} dataKey="value" cx="50%" cy="50%" innerRadius={50} outerRadius={80}>
                    {providerCounts.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-3">
                {providerCounts.map(p => (
                  <div key={p.name} className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: p.color }} />
                    <span className="text-sm">{p.name}</span>
                    <span className="text-sm font-semibold ml-auto stat-number" style={{ color: p.color }}>{p.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-[180px] flex items-center justify-center text-sm" style={{ color: 'var(--text-dim)' }}>
              No citations yet
            </div>
          )}
        </div>

        {/* Top domains bar chart */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-secondary)' }}>
            TOP CITED DOMAINS
          </h3>
          {topDomains.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={topDomains} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" tick={{ fill: 'var(--text-dim)', fontSize: 11 }} tickLine={false} />
                <YAxis type="category" dataKey="domain" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} tickLine={false} axisLine={false} width={100} />
                <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }} />
                <Bar dataKey="count" fill="var(--accent)" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[180px] flex items-center justify-center text-sm" style={{ color: 'var(--text-dim)' }}>
              No domain data yet
            </div>
          )}
        </div>
      </div>

      {/* Filter + citation list */}
      <div className="fade-in">
        <div className="flex items-center gap-3 mb-4">
          <Globe size={16} style={{ color: 'var(--accent)' }} />
          <h3 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>ALL CITATIONS</h3>
          <div className="flex items-center gap-1 ml-auto">
            {[
              { key: 'all', label: 'All' },
              { key: 'chatgpt', label: 'ChatGPT' },
              { key: 'googleAI', label: 'Google AI' },
              { key: 'perplexity', label: 'Perplexity' },
            ].map(opt => (
              <button
                key={opt.key}
                onClick={() => setFilterProvider(opt.key)}
                className="px-3 py-1 rounded-lg text-xs font-medium transition-all"
                style={{
                  background: filterProvider === opt.key ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                  color: filterProvider === opt.key ? 'var(--accent)' : 'var(--text-secondary)',
                  border: `1px solid ${filterProvider === opt.key ? 'var(--accent)' : 'var(--border)'}`,
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="card p-12 text-center">
            <Globe size={40} className="mx-auto mb-4" style={{ color: 'var(--text-dim)' }} />
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              No citations yet. Process queries to collect citation data.
            </p>
          </div>
        ) : (
          <div className="card overflow-hidden">
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {filtered.slice(0, 50).map(citation => (
                <div key={citation.id} className="flex items-center gap-4 px-4 py-3 hover:bg-white/5 transition-colors">
                  <div className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ background: providerColor(citation.provider) }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{citation.domain || 'Unknown domain'}</span>
                      {citation.is_brand_mention && (
                        <span className="badge text-xs" style={{ background: 'rgba(0,229,255,0.1)', color: 'var(--accent)', border: '1px solid rgba(0,229,255,0.2)' }}>
                          Brand mention
                        </span>
                      )}
                      {citation.sentiment && (
                        <span className="badge text-xs" style={{
                          background: citation.sentiment === 'positive' ? 'rgba(16,185,129,0.1)' : citation.sentiment === 'negative' ? 'rgba(244,63,94,0.1)' : 'rgba(148,163,184,0.1)',
                          color: citation.sentiment === 'positive' ? '#10B981' : citation.sentiment === 'negative' ? '#F43F5E' : '#94A3B8',
                          border: `1px solid ${citation.sentiment === 'positive' ? 'rgba(16,185,129,0.2)' : citation.sentiment === 'negative' ? 'rgba(244,63,94,0.2)' : 'rgba(148,163,184,0.2)'}`,
                        }}>
                          {citation.sentiment}
                        </span>
                      )}
                    </div>
                    {citation.title && (
                      <p className="text-xs truncate mt-0.5" style={{ color: 'var(--text-dim)' }}>{citation.title}</p>
                    )}
                  </div>
                  <div className="text-xs flex-shrink-0" style={{ color: 'var(--text-dim)' }}>
                    {providerLabel(citation.provider)}
                  </div>
                  {citation.url && (
                    <a href={citation.url} target="_blank" rel="noopener noreferrer"
                      className="p-1 rounded hover:bg-white/5 transition-colors flex-shrink-0">
                      <ExternalLink size={12} style={{ color: 'var(--text-dim)' }} />
                    </a>
                  )}
                </div>
              ))}
            </div>
            {filtered.length > 50 && (
              <div className="p-3 text-center text-xs" style={{ color: 'var(--text-dim)', borderTop: '1px solid var(--border)' }}>
                Showing 50 of {filtered.length} citations
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
