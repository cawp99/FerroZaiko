import { STATUS_META } from '@/domain/catalog'
import type { StockStatus } from '@/domain/types'
import { Badge } from '@/components/ui/badge'

export function StatusBadge({
  status,
  critical = false,
}: {
  status: StockStatus
  critical?: boolean
}) {
  const meta = STATUS_META[status]
  const tone = status === 'bajo' && critical ? 'error' : meta.tone
  return (
    <Badge tone={tone} dot>
      {meta.label}
    </Badge>
  )
}
