import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { ElementType } from 'react'

interface EmptyStateProps {
  icon: ElementType
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
  className?: string
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <Card className={cn('glass-panel', className)}>
      <CardContent className="flex flex-col items-center justify-center h-64 text-center">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center mb-4">
          <Icon className="w-7 h-7 text-primary" />
        </div>
        <p className="font-medium">{title}</p>
        {description ? <p className="text-sm text-muted-foreground mt-1">{description}</p> : null}
        {actionLabel && onAction ? (
          <Button variant="outline" onClick={onAction} className="mt-4">
            {actionLabel}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  )
}
