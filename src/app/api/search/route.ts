import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { cache } from '@/lib/redis'

const DEFAULT_LIMIT = 5
const MAX_LIMIT = 20
const MAX_PAGE = 50
const MAX_QUERY_LENGTH = 100

const CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
}

type SearchResult = {
  id: string
  title: string
  excerpt: string
  href: string
  category: string
  icon: string
}

type SearchPayload = {
  results: SearchResult[]
  total: number
  page: number
  limit: number
  hasMore: boolean
}

function toPositiveInt(value: string | null, fallback: number, max: number) {
  const n = Number.parseInt(value ?? '', 10)
  if (!Number.isFinite(n) || n < 1) return fallback
  return Math.min(n, max)
}

// `limit` and `page` apply to each content type (articles, events, programs),
// so one page holds at most 3 x limit results.
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const q = (searchParams.get('q')?.trim() ?? '').slice(0, MAX_QUERY_LENGTH)
  const limit = toPositiveInt(searchParams.get('limit'), DEFAULT_LIMIT, MAX_LIMIT)
  const page = toPositiveInt(searchParams.get('page'), 1, MAX_PAGE)

  if (q.length < 2) {
    const empty: SearchPayload = { results: [], total: 0, page, limit, hasMore: false }
    return NextResponse.json(empty)
  }

  const cacheKey = `search:${q.toLowerCase()}:${limit}:${page}`
  const cached = await cache.get<SearchPayload>(cacheKey)
  if (cached) return NextResponse.json(cached, { headers: CACHE_HEADERS })

  const skip = (page - 1) * limit
  const take = limit + 1 // one extra row tells us whether another page exists

  try {
    const [articles, events, programs] = await Promise.all([
      prisma.article.findMany({
        where: {
          isPublished: true,
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { excerpt: { contains: q, mode: 'insensitive' } },
            { tags: { has: q.toLowerCase() } },
          ],
        },
        select: { slug: true, title: true, excerpt: true, category: true },
        orderBy: { publishedAt: 'desc' },
        skip,
        take,
      }),
      prisma.event.findMany({
        where: {
          status: { not: 'CANCELLED' },
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { slug: true, title: true, description: true, type: true },
        orderBy: { startDate: 'desc' },
        skip,
        take,
      }),
      prisma.program.findMany({
        where: {
          isActive: true,
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { slug: true, name: true, description: true },
        orderBy: { order: 'asc' },
        skip,
        take,
      }),
    ])

    const hasMore = [articles, events, programs].some(rows => rows.length > limit)

    const results: SearchResult[] = [
      ...articles.slice(0, limit).map(a => ({
        id: a.slug,
        title: a.title,
        excerpt: a.excerpt.slice(0, 100) + '...',
        href: `/news/${a.slug}`,
        category: a.category.replace('_', ' '),
        icon: 'FileText',
      })),
      ...events.slice(0, limit).map(e => ({
        id: e.slug,
        title: e.title,
        excerpt: e.description.slice(0, 100) + '...',
        href: `/events/${e.slug}`,
        category: 'Event',
        icon: 'Calendar',
      })),
      ...programs.slice(0, limit).map(p => ({
        id: p.slug,
        title: p.name,
        excerpt: p.description.slice(0, 100) + '...',
        href: `/programs/${p.slug}`,
        category: 'Program',
        icon: 'BookOpen',
      })),
    ]

    const payload: SearchPayload = { results, total: results.length, page, limit, hasMore }
    await cache.set(cacheKey, payload, 300)

    return NextResponse.json(payload, { headers: CACHE_HEADERS })
  } catch (error) {
    console.error('Search API error:', error)
    return NextResponse.json({ error: 'Search failed' }, { status: 500 })
  }
}
