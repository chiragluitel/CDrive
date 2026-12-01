import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export function MetricCard({ label, value, icon: Icon, detail, className }: { label: string; value: ReactNode; icon: LucideIcon; detail?: ReactNode; className?: string }) {
  return (
    <Card className={cn('p-5', className)}>
      <div className="flex items-center gap-2 text-label-2">
        <Icon className="h-4 w-4" />
        <p className="type-subhead font-medium">{label}</p>
      </div>
      <p className="type-title-1 mt-3 tabular-nums text-label">{value}</p>
      {detail ? <div className="type-footnote mt-1 text-label-2">{detail}</div> : null}
    </Card>
  )
}
