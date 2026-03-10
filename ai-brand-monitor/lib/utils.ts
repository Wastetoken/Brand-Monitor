import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return n.toString()
}

export function formatPercent(n: number, decimals = 1): string {
  return `${n.toFixed(decimals)}%`
}

export function sentimentColor(sentiment: string): string {
  if (sentiment === 'positive') return 'text-emerald-400'
  if (sentiment === 'negative') return 'text-rose-400'
  return 'text-slate-400'
}

export function priorityColor(priority: string): string {
  if (priority === 'high') return 'text-rose-400 bg-rose-400/10 border-rose-400/20'
  if (priority === 'medium') return 'text-amber-400 bg-amber-400/10 border-amber-400/20'
  return 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20'
}

export function providerColor(provider: string): string {
  if (provider === 'chatgpt') return '#10B981'
  if (provider === 'googleAI') return '#3B82F6'
  if (provider === 'perplexity') return '#8B5CF6'
  return '#64748B'
}

export function providerLabel(provider: string): string {
  if (provider === 'chatgpt') return 'ChatGPT'
  if (provider === 'googleAI') return 'Google AI'
  if (provider === 'perplexity') return 'Perplexity'
  return provider
}
