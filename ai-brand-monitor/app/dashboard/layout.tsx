'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Brand } from '@/types'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard, Search, Globe, BarChart3, Lightbulb,
  Plus, ChevronDown, LogOut, Settings, Zap, Menu, X
} from 'lucide-react'

const NAV = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/queries', label: 'Queries', icon: Search },
  { href: '/dashboard/citations', label: 'Citations', icon: Globe },
  { href: '/dashboard/competitors', label: 'Competitors', icon: BarChart3 },
  { href: '/dashboard/analytics', label: 'Analytics', icon: Zap },
  { href: '/dashboard/recommendations', label: 'Insights', icon: Lightbulb },
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  const [brands, setBrands] = useState<Brand[]>([])
  const [selectedBrand, setSelectedBrand] = useState<Brand | null>(null)
  const [brandOpen, setBrandOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [userEmail, setUserEmail] = useState('')

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth'); return }
      setUserEmail(user.email || '')

      const { data } = await supabase
        .from('brands')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (data && data.length > 0) {
        setBrands(data)
        const stored = localStorage.getItem('selectedBrandId')
        const match = stored ? data.find(b => b.id === stored) : null
        setSelectedBrand(match || data[0])
      }
    }
    load()
  }, [])

  function selectBrand(brand: Brand) {
    setSelectedBrand(brand)
    localStorage.setItem('selectedBrandId', brand.id)
    setBrandOpen(false)
  }

  async function signOut() {
    await supabase.auth.signOut()
    router.push('/auth')
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--bg)' }}>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 z-20 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={cn(
        'fixed lg:relative inset-y-0 left-0 z-30 flex flex-col w-64 transition-transform duration-300',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      )} style={{ background: 'var(--bg-card)', borderRight: '1px solid var(--border)' }}>

        {/* Logo */}
        <div className="flex items-center gap-3 px-6 py-5" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #00E5FF, #7C3AED)' }}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
              <path d="M8 1L15 8L8 15L1 8L8 1Z" fill="white" />
            </svg>
          </div>
          <span className="font-bold text-lg" style={{ letterSpacing: '-0.02em' }}>BrandPulse</span>
          <button className="ml-auto lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X size={18} style={{ color: 'var(--text-secondary)' }} />
          </button>
        </div>

        {/* Brand Selector */}
        <div className="px-4 py-4" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="relative">
            <button
              onClick={() => setBrandOpen(!brandOpen)}
              className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg transition-colors"
              style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-bright)' }}
            >
              <div className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 text-xs font-bold"
                style={{ background: 'var(--accent-dim)', color: 'var(--accent)' }}>
                {selectedBrand?.company_name?.[0]?.toUpperCase() || '?'}
              </div>
              <span className="text-sm font-medium truncate flex-1 text-left">
                {selectedBrand?.company_name || 'Select Brand'}
              </span>
              <ChevronDown size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
            </button>

            {brandOpen && (
              <div className="absolute top-full left-0 right-0 mt-1 rounded-lg overflow-hidden z-10"
                style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-bright)', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}>
                {brands.map(brand => (
                  <button
                    key={brand.id}
                    onClick={() => selectBrand(brand)}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-sm transition-colors hover:bg-white/5"
                    style={{ color: brand.id === selectedBrand?.id ? 'var(--accent)' : 'var(--text-primary)' }}
                  >
                    <div className="w-5 h-5 rounded flex items-center justify-center text-xs font-bold flex-shrink-0"
                      style={{ background: brand.id === selectedBrand?.id ? 'var(--accent-dim)' : 'var(--border)', color: 'inherit' }}>
                      {brand.company_name[0].toUpperCase()}
                    </div>
                    {brand.company_name}
                  </button>
                ))}
                <div style={{ borderTop: '1px solid var(--border)' }}>
                  <Link
                    href="/dashboard/brands/new"
                    onClick={() => setBrandOpen(false)}
                    className="flex items-center gap-2 px-3 py-2.5 text-sm transition-colors hover:bg-white/5"
                    style={{ color: 'var(--accent)' }}
                  >
                    <Plus size={14} /> Add brand
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all"
                style={{
                  background: active ? 'var(--accent-dim)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  borderLeft: active ? '2px solid var(--accent)' : '2px solid transparent',
                }}
              >
                <Icon size={16} />
                {label}
              </Link>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="px-4 py-4 space-y-2" style={{ borderTop: '1px solid var(--border)' }}>
          <Link href="/dashboard/brands/new"
            className="flex items-center gap-2 w-full px-3 py-2.5 rounded-lg text-sm font-semibold transition-all"
            style={{ background: 'linear-gradient(135deg, rgba(0,229,255,0.15), rgba(124,58,237,0.15))', color: 'var(--accent)', border: '1px solid var(--accent-dim)' }}>
            <Plus size={15} /> New Brand
          </Link>
          <div className="flex items-center gap-2 px-2 py-2">
            <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
              style={{ background: 'var(--accent-2-dim)', color: 'var(--accent-2)' }}>
              {userEmail[0]?.toUpperCase()}
            </div>
            <span className="text-xs truncate flex-1" style={{ color: 'var(--text-secondary)' }}>{userEmail}</span>
            <button onClick={signOut} className="p-1 rounded hover:bg-white/5 transition-colors">
              <LogOut size={14} style={{ color: 'var(--text-dim)' }} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile header */}
        <div className="lg:hidden flex items-center gap-3 px-4 py-3" style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-card)' }}>
          <button onClick={() => setSidebarOpen(true)}>
            <Menu size={20} style={{ color: 'var(--text-secondary)' }} />
          </button>
          <span className="font-bold">BrandPulse</span>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Pass selected brand via context or prop-drilling — simple approach: URL param */}
          {children}
        </div>
      </main>
    </div>
  )
}
