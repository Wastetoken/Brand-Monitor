export interface Brand {
  id: string
  user_id: string
  company_name: string
  domain: string | null
  description: string | null
  competitors: string[]
  created_at: string
  updated_at: string
}

export interface Query {
  id: string
  brand_id: string
  user_id: string
  query_text: string
  category: string | null
  status: 'pending' | 'processing' | 'completed' | 'failed'
  processing_session_id: string | null
  results: QueryResults
  processed_at: string | null
  created_at: string
}

export interface QueryResults {
  chatgpt?: {
    response: string
    citations: CitationRef[]
    brand_mentioned: boolean
    sentiment: string
  }
  googleAI?: {
    aiOverview: string
    citations: CitationRef[]
    brand_mentioned: boolean
    sentiment: string
  }
  perplexity?: {
    response: string
    citations: CitationRef[]
    brand_mentioned: boolean
    sentiment: string
  }
}

export interface CitationRef {
  domain: string
  url?: string
  title?: string
}

export interface Citation {
  id: string
  brand_id: string
  query_id: string | null
  user_id: string
  provider: 'chatgpt' | 'googleAI' | 'perplexity'
  domain: string | null
  url: string | null
  title: string | null
  is_brand_mention: boolean
  is_domain_citation: boolean
  sentiment: 'positive' | 'neutral' | 'negative'
  context: string | null
  recorded_at: string
}

export interface Competitor {
  id: string
  brand_id: string
  user_id: string
  name: string
  domain: string | null
  mentions: number
  visibility_score: number
  top_provider: string | null
  sentiment: string
  last_updated: string
}

export interface Analytics {
  id: string
  brand_id: string
  user_id: string
  date: string
  brand_mentions: number
  total_citations: number
  domain_citations: number
  visibility_score: number
  sentiment_score: number
  chatgpt_mentions: number
  googleai_mentions: number
  perplexity_mentions: number
  queries_processed: number
  created_at: string
}

export interface Recommendation {
  id: string
  brand_id: string
  user_id: string
  title: string
  description: string | null
  category: string | null
  priority: 'high' | 'medium' | 'low'
  read_time: string | null
  rating: number | null
  detail_content: string | null
  created_at: string
}

export interface DashboardStats {
  totalBrandMentions: number
  totalCitations: number
  visibilityScore: number
  sentimentScore: number
  totalQueries: number
  competitorCount: number
}

export interface ProviderStats {
  chatgpt: number
  googleAI: number
  perplexity: number
}
