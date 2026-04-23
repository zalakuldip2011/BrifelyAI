import { motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ElementType } from 'react'

interface StatusMessageProps {
  type: 'success' | 'error' | 'info' | 'warning'
  message: string
  className?: string
}

const styles: Record<StatusMessageProps['type'], string> = {
  success: 'bg-green-500/10 text-green-600 border border-green-500/20',
  error: 'bg-red-500/10 text-red-500 border border-red-500/20',
  info: 'bg-primary/10 text-primary border border-primary/20',
  warning: 'bg-amber-500/10 text-amber-600 border border-amber-500/20',
}

const icons: Record<StatusMessageProps['type'], ElementType> = {
  success: CheckCircle2,
  error: AlertTriangle,
  info: Info,
  warning: ShieldAlert,
}

export function StatusMessage({ type, message, className }: StatusMessageProps) {
  const Icon = icons[type]

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={cn('p-3 rounded-lg flex items-center gap-2 text-sm', styles[type], className)}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span>{message}</span>
    </motion.div>
  )
}
