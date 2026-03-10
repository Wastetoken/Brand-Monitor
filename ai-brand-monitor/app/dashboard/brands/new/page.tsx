'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Plus, ArrowLeft, Globe } from 'lucide-react'
import Link from 'next/link'

export default function NewBrandPage() {
  const router = useRouter()
  const supabase = createClient()
  const [companyName, setCompanyName] = useState('')
  const [domain, setDomain] = useState('')
  const [description, setDescription] = useState('')
  const [competitors, setCompetitors] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!companyName.trim()) return
    setLoading(true)
    setError('')

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/auth'); return }

    const competitorList = competitors
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)

    const { data, error } = await supabase.from('brands').insert({
      user_id: user.id,
      company_name: companyName.trim(),
      domain: domain.trim() || null,
      description: description.trim() || null,
      competitors: competitorList,
    }).select().single()

    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }

    localStorage.setItem('selectedBrandId', data.id)
    router.push('/dashboard')
  }

  return (
    <div className="p-6 max-w-xl">
      <div className="mb-6 fade-in">
        <Link href="/dashboard" className="flex items-center gap-2 text-sm mb-4"
          style={{ color: 'var(--text-secondary)' }}>
          <ArrowLeft size={14} /> Back to dashboard
        </Link>
        <h1 className="text-2xl font-bold" style={{ letterSpacing: '-0.03em' }}>Add Brand</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '2px' }}>
          Start monitoring your brand across AI platforms
        </p>
      </div>

      <div className="card p-6 fade-in">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>
              COMPANY NAME *
            </label>
            <input
              value={companyName}
              onChange={e => setCompanyName(e.target.value)}
              placeholder="e.g. Acme Corporation"
              required
              className="w-full px-4 py-3 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>
              WEBSITE DOMAIN
            </label>
            <div className="relative">
              <Globe size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-dim)' }} />
              <input
                value={domain}
                onChange={e => setDomain(e.target.value)}
                placeholder="acme.com"
                className="w-full pl-9 pr-4 py-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>
              DESCRIPTION
            </label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Brief description of your company and what it does..."
              rows={3}
              className="w-full px-4 py-3 text-sm resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>
              COMPETITORS <span style={{ color: 'var(--text-dim)', fontWeight: 400 }}>(comma-separated)</span>
            </label>
            <input
              value={competitors}
              onChange={e => setCompetitors(e.target.value)}
              placeholder="Competitor A, Competitor B, Competitor C"
              className="w-full px-4 py-3 text-sm"
            />
            <p className="text-xs mt-1" style={{ color: 'var(--text-dim)' }}>
              These will be tracked for Share of Voice analysis
            </p>
          </div>

          {error && (
            <div className="px-4 py-3 rounded-lg text-sm"
              style={{ background: 'rgba(244,63,94,0.1)', border: '1px solid rgba(244,63,94,0.2)', color: '#F43F5E' }}>
              {error}
            </div>
          )}

          <button type="submit" disabled={loading || !companyName.trim()} className="btn-primary w-full flex items-center justify-center gap-2">
            {loading ? 'Creating...' : <><Plus size={14} /> Create Brand</>}
          </button>
        </form>
      </div>
    </div>
  )
}
