'use client'

import dynamic from 'next/dynamic'

// The chat UI (and its framer-motion code) is not needed for first paint.
export const KomaiWidgetLazy = dynamic(
  () => import('./KomaiWidget').then((m) => m.KomaiWidget),
  { ssr: false }
)
