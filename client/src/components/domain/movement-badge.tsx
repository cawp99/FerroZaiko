import { MOVEMENT_META } from '@/domain/catalog'
import type { MovementType } from '@/domain/types'
import { Badge } from '@/components/ui/badge'

export function MovementBadge({ type }: { type: MovementType }) {
  const meta = MOVEMENT_META[type]
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  )
}
