'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Query, Brand } from '@/types'
import { formatNumber } from '@/lib/utils'
import { Search, Plus, Play, Trash2, RefreshCw, CheckCircle, XCircle, Clock, Loader2, ChevronDown, ChevronUp } from 'lucide-react'

const CATEGORIES = ['All', 'General', 'Product', 'Comparison', 'Support', 'Industry']

export default function QueriesPage() {
  const supabase = createClient()
  const [brand, setBrand] = useState<Brand | null>(null)
  const [queries, setQueries] = useState<Query[]>([])
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState<string | null>(null)
  const [newQuery, setNewQuery] = useState('')
  const [newCategory, setNewCategory] = useState('General')
  const [filterCategory, setFilterCategory] = useState('All')
  const [filterStatus, setFilterStatus] = useState('All')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [addingQuery, setAddingQuery] = useState(false)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const brandId = localStorage.getItem('selectedBrandId')
    const brandQuery = brandId
      ? supabase.from('brands').select('*').eq('id', brandId).single()
      : supabase.from('brands').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(1).single()

    const { data: brandData } = await brandQuery
    setBrand(brandData)
    if (!brandData) { setLoading(false); return }

    const { data: queryData } = await supabase
      .from('queries')
      .select('*')
      .eq('brand_id', brandData.id)
      .order('created_at', { ascending: false })

    setQueries(queryData || [])
    setLoading(false)
  }

  async function addQuery() {
    if (!newQuery.trim() || !brand) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data, error } = await supabase.from('queries').insert({
      brand_id: brand.id,
      user_id: user.id,
      query_text: newQuery.trim(),
      category: newCategory,
      status: 'pending',
    }).select().single()

    if (!error && data) {
      setQueries(prev => [data, ...prev])
      setNewQuery('')
    }
  }

  async function runQuery(query: Query) {
    if (!brand || processing) return
    setProcessing(query.id)

    // Update status to processing
    await supabase.from('queries').update({ status: 'processing' }).eq('id', query.id)
    setQueries(prev => prev.map(q => q.id === query.id ? { ...q, status: 'processing' } : q))

    try {
      const res = await fetch('/api/process-query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ queryId: query.id, brandId: brand.id }),
      })

      if (res.ok) {
        const data = await res.json()
        setQueries(prev => prev.map(q => q.id === query.id ? { ...q, ...data.query } : q))
      } else {
        await supabase.from('queries').update({ status: 'failed' }).eq('id', query.id)
        setQueries(prev => prev.map(q => q.id === query.id ? { ...q, status: 'failed' } : q))
      }
    } catch {
      await supabase.from('queries').update({ status: 'failed' }).eq('id', query.id)
      setQueries(prev => prev.map(q => q.id === query.id ? { ...q, status: 'failed' } : q))
    }

    setProcessing(null)
  }

  async function deleteQuery(id: string) {
    await supabase.from('queries').delete().eq('id', id)
    setQueries(prev => prev.filter(q => q.id !== id))
  }

  const filtered = queries.filter(q => {
    const catOk = filterCategory === 'All' || q.category === filterCategory
    const statOk = filterStatus === 'All' || q.status === filterStatus.toLowerCase()
    return catOk && statOk
  })

  function StatusBadge({ status }: { status: string }) {
    const config: Record<string, { icon: any; color: string; label: string }> = {
      completed: { icon: CheckCircle, color: 'var(--green)', label: 'Completed' },
      failed: { icon: XCircle, color: 'var(--red)', label: 'Failed' },
      processing: { icon: Loader2, color: 'var(--accent)', label: 'Processing' },
      pending: { icon: Clock, color: 'var(--amber)', label: 'Pending' },
    }
    const c = config[status] || config.pending
    return (
      <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: c.color }}>
        <c.icon size={12} className={status === 'processing' ? 'animate-spin' : ''} />
        {c.label}
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between fade-in">
        <div>
          <h1 className="text-2xl font-bold" style={{ letterSpacing: '-0.03em' }}>Queries</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '2px' }}>
            {formatNumber(queries.length)} queries · {formatNumber(queries.filter(q => q.status === 'completed').length)} processed
          </p>
        </div>
        <button onClick={() => setAddingQuery(!addingQuery)} className="btn-primary flex items-center gap-2 text-sm">
          <Plus size={14} /> Add Query
        </button>
      </div>

      {/* Add Query Form */}
      {addingQuery && (
        <div className="card p-5 fade-in">
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-secondary)' }}>NEW QUERY</h3>
          <div className="space-y-3">
            <textarea
              value={newQuery}
              onChange={e => setNewQuery(e.target.value)}
              placeholder="e.g. What is the best CRM software for small businesses?"
              rows={3}
              className="w-full px-4 py-3 text-sm resize-none"
              style={{ fontSize: '14px' }}
            />
            <div className="flex items-center gap-3">
              <select
                value={newCategory}
                onChange={e => setNewCategory(e.target.value)}
                className="px-3 py-2 text-sm"
                style={{ fontSize: '14px' }}
              >
                {CATEGORIES.filter(c => c !== 'All').map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <button onClick={addQuery} className="btn-primary text-sm">
                Save Query
              </button>
              <button onClick={() => setAddingQuery(false)} className="btn-secondary text-sm">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap fade-in">
        <div className="flex items-center gap-1">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
              style={{
                background: filterCategory === cat ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                color: filterCategory === cat ? 'var(--accent)' : 'var(--text-secondary)',
                border: `1px solid ${filterCategory === cat ? 'var(--accent)' : 'var(--border)'}`,
              }}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 ml-auto">
          {['All', 'Pending', 'Completed', 'Failed'].map(s => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
              style={{
                background: filterStatus === s ? 'rgba(124,58,237,0.15)' : 'var(--bg-elevated)',
                color: filterStatus === s ? '#7C3AED' : 'var(--text-secondary)',
                border: `1px solid ${filterStatus === s ? '#7C3AED' : 'var(--border)'}`,
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Query list */}
      {loading ? (
        <div className="flex items-center justify-center h-32">
          <RefreshCw className="animate-spin" size={20} style={{ color: 'var(--accent)' }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center">
          <Search size={40} className="mx-auto mb-4" style={{ color: 'var(--text-dim)' }} />
          <h3 className="text-base font-semibold mb-2">No queries yet</h3>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Add queries to start monitoring your brand across AI platforms
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(query => (
            <div key={query.id} className="card overflow-hidden fade-in">
              <div className="flex items-center gap-4 p-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    {query.category && (
                      <span className="badge text-xs px-2 py-0.5"
                        style={{ background: 'var(--accent-dim)', color: 'var(--accent)', border: '1px solid var(--accent-dim)' }}>
                        {query.category}
                      </span>
                    )}
                    <StatusBadge status={query.status} />
                  </div>
                  <p className="text-sm font-medium truncate">{query.query_text}</p>
                  {query.processed_at && (
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>
                      Processed {new Date(query.processed_at).toLocaleDateString()}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {query.status === 'completed' && (
                    <button
                      onClick={() => setExpandedId(expandedId === query.id ? null : query.id)}
                      className="p-2 rounded-lg transition-colors hover:bg-white/5"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {expandedId === query.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                  )}
                  {(query.status === 'pending' || query.status === 'failed') && (
                    <button
                      onClick={() => runQuery(query)}
                      disabled={!!processing}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all disabled:opacity-50"
                      style={{ background: 'var(--accent-dim)', color: 'var(--accent)', border: '1px solid var(--accent-dim)' }}
                    >
                      {processing === query.id
                        ? <><Loader2 size={12} className="animate-spin" /> Running</>
                        : <><Play size={12} /> Run</>}
                    </button>
                  )}
                  <button
                    onClick={() => deleteQuery(query.id)}
                    className="p-2 rounded-lg transition-colors hover:bg-red-500/10"
                    style={{ color: 'var(--text-dim)' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Expanded results */}
              {expandedId === query.id && query.results && (
                <div style={{ borderTop: '1px solid var(--border)' }}>
                  <div className="grid grid-cols-1 md:grid-cols-3" style={{ borderTop: '1px solid var(--border)' }}>
                    {(['chatgpt', 'googleAI', 'perplexity'] as const).map(provider => {
                      const result = provider === 'googleAI'
                        ? query.results.googleAI
                        : query.results[provider]
                      const text = provider === 'googleAI'
                        ? (query.results.googleAI as any)?.aiOverview
                        : (result as any)?.response

                      return (
                        <div key={provider} className="p-4" style={{ borderRight: provider !== 'perplexity' ? '1px solid var(--border)' : undefined }}>
                          <div className="flex items-center gap-2 mb-3">
                            <div className="w-2 h-2 rounded-full" style={{ background: provider === 'chatgpt' ? '#10B981' : provider === 'googleAI' ? '#3B82F6' : '#8B5CF6' }} />
                            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                              {provider === 'chatgpt' ? 'ChatGPT' : provider === 'googleAI' ? 'Google AI' : 'Perplexity'}
                            </span>
                            {(result as any)?.brand_mentioned && (
                              <span className="badge ml-auto" style={{ background: 'rgba(16,185,129,0.1)', color: '#10B981', border: '1px solid rgba(16,185,129,0.2)' }}>
                                ✓ Mentioned
                              </span>
                            )}
                          </div>
                          {text ? (
                            <p className="text-xs line-clamp-4" style={{ color: 'var(--text-secondary)', lineHeight: '1.6' }}>{text}</p>
                          ) : (
                            <p className="text-xs" style={{ color: 'var(--text-dim)' }}>No response available</p>
                          )}
                          {(result as any)?.citations?.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {(result as any).citations.slice(0, 3).map((c: any, i: number) => (
                                <span key={i} className="text-xs px-1.5 py-0.5 rounded"
                                  style={{ background: 'var(--bg)', color: 'var(--text-dim)', border: '1px solid var(--border)' }}>
                                  {c.domain}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
