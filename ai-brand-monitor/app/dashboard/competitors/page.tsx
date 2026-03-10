'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Competitor, Brand } from '@/types'
import { formatNumber } from '@/lib/utils'
import { BarChart3, Plus, Trash2, RefreshCw, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from 'recharts'

const COLORS = ['#00E5FF', '#7C3AED', '#10B981', '#F59E0B', '#F43F5E', '#3B82F6', '#EC4899', '#8B5CF6']

export default function CompetitorsPage() {
  const supabase = createClient()
  const [brand, setBrand] = useState<Brand | null>(null)
  const [competitors, setCompetitors] = useState<Competitor[]>([])
  const [loading, setLoading] = useState(true)
  const [brandMentions, setBrandMentions] = useState(0)
  const [newName, setNewName] = useState('')
  const [newDomain, setNewDomain] = useState('')
  const [adding, setAdding] = useState(false)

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

    const [{ data: compData }, { data: analyticsData }] = await Promise.all([
      supabase.from('competitors').select('*').eq('brand_id', brandData.id).order('mentions', { ascending: false }),
      supabase.from('analytics').select('brand_mentions').eq('brand_id', brandData.id),
    ])

    setCompetitors(compData || [])
    setBrandMentions((analyticsData || []).reduce((s, a) => s + a.brand_mentions, 0))
    setLoading(false)
  }

  async function addCompetitor() {
    if (!newName.trim() || !brand) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data, error } = await supabase.from('competitors').insert({
      brand_id: brand.id,
      user_id: user.id,
      name: newName.trim(),
      domain: newDomain.trim() || null,
      mentions: 0,
      visibility_score: 0,
    }).select().single()

    if (!error && data) {
      setCompetitors(prev => [...prev, data].sort((a, b) => b.mentions - a.mentions))
      setNewName('')
      setNewDomain('')
      setAdding(false)
    }
  }

  async function deleteCompetitor(id: string) {
    await supabase.from('competitors').delete().eq('id', id)
    setCompetitors(prev => prev.filter(c => c.id !== id))
  }

  const totalMentions = brandMentions + competitors.reduce((s, c) => s + c.mentions, 0)

  const sovData = [
    { name: brand?.company_name || 'Your Brand', value: brandMentions, color: '#00E5FF' },
    ...competitors.map((c, i) => ({ name: c.name, value: c.mentions, color: COLORS[(i + 1) % COLORS.length] })),
  ].filter(d => d.value > 0)

  const visibilityData = competitors.map(c => ({
    name: c.name,
    visibility: c.visibility_score,
    mentions: c.mentions,
  }))

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <RefreshCw className="animate-spin" size={20} style={{ color: 'var(--accent)' }} />
    </div>
  )

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between fade-in">
        <div>
          <h1 className="text-2xl font-bold" style={{ letterSpacing: '-0.03em' }}>Competitors</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '2px' }}>
            Share of voice analysis · {competitors.length} competitors tracked
          </p>
        </div>
        <button onClick={() => setAdding(!adding)} className="btn-primary flex items-center gap-2 text-sm">
          <Plus size={14} /> Add Competitor
        </button>
      </div>

      {/* Add competitor form */}
      {adding && (
        <div className="card p-5 fade-in">
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-secondary)' }}>ADD COMPETITOR</h3>
          <div className="flex items-center gap-3 flex-wrap">
            <input
              value={newName}
              onChange={e => setNewName(e.target.value)}
              placeholder="Company name"
              className="px-3 py-2 text-sm flex-1 min-w-[180px]"
            />
            <input
              value={newDomain}
              onChange={e => setNewDomain(e.target.value)}
              placeholder="domain.com (optional)"
              className="px-3 py-2 text-sm flex-1 min-w-[180px]"
            />
            <button onClick={addCompetitor} className="btn-primary text-sm">Add</button>
            <button onClick={() => setAdding(false)} className="btn-secondary text-sm">Cancel</button>
          </div>
        </div>
      )}

      {competitors.length === 0 ? (
        <div className="card p-12 text-center fade-in">
          <BarChart3 size={40} className="mx-auto mb-4" style={{ color: 'var(--text-dim)' }} />
          <h3 className="text-base font-semibold mb-2">No competitors tracked yet</h3>
          <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
            Add competitors to compare your brand's share of voice in AI responses
          </p>
          <button onClick={() => setAdding(true)} className="btn-primary text-sm">
            Add Your First Competitor
          </button>
        </div>
      ) : (
        <>
          {/* SOV Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 fade-in">
            {[
              { label: 'Your Brand SOV', value: totalMentions > 0 ? `${Math.round(brandMentions / totalMentions * 100)}%` : '—', color: 'var(--accent)' },
              { label: 'Your Mentions', value: formatNumber(brandMentions), color: 'var(--accent)' },
              { label: 'Competitor Mentions', value: formatNumber(competitors.reduce((s, c) => s + c.mentions, 0)), color: 'var(--red)' },
              { label: 'Avg Competitor Visibility', value: competitors.length > 0 ? `${Math.round(competitors.reduce((s, c) => s + c.visibility_score, 0) / competitors.length)}%` : '—', color: '#F59E0B' },
            ].map(s => (
              <div key={s.label} className="card p-4">
                <div className="stat-number text-2xl font-bold mb-1" style={{ color: s.color }}>{s.value}</div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 fade-in">
            {/* SOV Pie */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-secondary)' }}>SHARE OF VOICE</h3>
              {sovData.length > 0 ? (
                <div className="flex items-center gap-4">
                  <ResponsiveContainer width={180} height={200}>
                    <PieChart>
                      <Pie data={sovData} dataKey="value" cx="50%" cy="50%" innerRadius={55} outerRadius={85}>
                        {sovData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex-1 space-y-2">
                    {sovData.map(d => (
                      <div key={d.name} className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: d.color }} />
                        <span className="text-xs truncate flex-1">{d.name}</span>
                        <span className="text-xs font-semibold stat-number" style={{ color: d.color }}>
                          {totalMentions > 0 ? `${Math.round(d.value / totalMentions * 100)}%` : '0%'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="h-[200px] flex items-center justify-center text-sm" style={{ color: 'var(--text-dim)' }}>
                  Process queries to populate SOV data
                </div>
              )}
            </div>

            {/* Visibility comparison */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-secondary)' }}>VISIBILITY COMPARISON</h3>
              {visibilityData.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={visibilityData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="name" tick={{ fill: 'var(--text-dim)', fontSize: 10 }} tickLine={false} />
                    <YAxis tick={{ fill: 'var(--text-dim)', fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="visibility" name="Visibility %" fill="#7C3AED" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="mentions" name="Mentions" fill="var(--accent)" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[200px] flex items-center justify-center text-sm" style={{ color: 'var(--text-dim)' }}>
                  No visibility data yet
                </div>
              )}
            </div>
          </div>

          {/* Competitor table */}
          <div className="card overflow-hidden fade-in">
            <div className="p-4" style={{ borderBottom: '1px solid var(--border)' }}>
              <h3 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                COMPETITOR BREAKDOWN
              </h3>
            </div>
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {competitors.map((comp, i) => {
                const sov = totalMentions > 0 ? Math.round(comp.mentions / totalMentions * 100) : 0
                const threat = comp.visibility_score >= 70 ? 'High' : comp.visibility_score >= 40 ? 'Med' : 'Low'
                const threatColor = threat === 'High' ? 'var(--red)' : threat === 'Med' ? 'var(--amber)' : 'var(--green)'

                return (
                  <div key={comp.id} className="flex items-center gap-4 px-4 py-3 hover:bg-white/5 transition-colors">
                    <div className="flex items-center justify-center w-8 h-8 rounded-full text-xs font-bold text-white flex-shrink-0"
                      style={{ background: COLORS[i % COLORS.length] }}>
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{comp.name}</span>
                        <span className="badge text-xs" style={{ background: `${threatColor}18`, color: threatColor, border: `1px solid ${threatColor}30` }}>
                          {threat} threat
                        </span>
                      </div>
                      {comp.domain && <p className="text-xs" style={{ color: 'var(--text-dim)' }}>{comp.domain}</p>}
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className="text-sm font-semibold stat-number">{formatNumber(comp.mentions)}</div>
                      <div className="text-xs" style={{ color: 'var(--text-dim)' }}>mentions</div>
                    </div>
                    <div className="text-right flex-shrink-0 w-16">
                      <div className="text-sm font-semibold stat-number" style={{ color: 'var(--accent)' }}>{sov}%</div>
                      <div className="text-xs" style={{ color: 'var(--text-dim)' }}>SOV</div>
                    </div>
                    <div className="text-right flex-shrink-0 w-20">
                      <div className="text-sm font-semibold stat-number">{comp.visibility_score}%</div>
                      <div className="text-xs" style={{ color: 'var(--text-dim)' }}>visibility</div>
                    </div>
                    {comp.top_provider && (
                      <div className="text-xs flex-shrink-0" style={{ color: 'var(--text-secondary)' }}>
                        via {comp.top_provider}
                      </div>
                    )}
                    <button onClick={() => deleteCompetitor(comp.id)} className="p-1.5 rounded hover:bg-red-500/10 transition-colors flex-shrink-0">
                      <Trash2 size={13} style={{ color: 'var(--text-dim)' }} />
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
