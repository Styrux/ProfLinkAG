import type { ReactNode } from 'react'

import { cn } from '../utils/cn'

interface CardProps {
  children: ReactNode
  className?: string
}

export function Card({ children, className }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-slate-50 p-6 shadow-panel',
        className,
      )}
    >
      {children}
    </div>
  )
}
