import { Check, Minus, Star, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { verdictLabel, type Verdict } from '@/data/verdict'
import { cn } from '@/lib/utils'

const styles = {
  best: { icon: Star, variant: 'default' },
  good: { icon: Check, variant: 'secondary' },
  ok: { icon: Minus, variant: 'outline' },
  weak: { icon: X, variant: 'destructive' },
} as const

// 评级徽标：图标 + 中文
export function VerdictIcon(props: { verdict: Verdict }) {
  const style = styles[props.verdict]
  const Icon = style.icon

  return (
    <Badge variant={style.variant}>
      <Icon />
      {verdictLabel[props.verdict]}
    </Badge>
  )
}

const colors = { best: 'text-primary', good: 'text-primary', ok: 'text-muted-foreground', weak: 'text-destructive' }

// 只有图标的评级，悬停看文字；solid 压在图上用，带底色
export function VerdictMark(props: { verdict: Verdict; solid?: boolean }) {
  const Icon = styles[props.verdict].icon
  return (
    <span title={verdictLabel[props.verdict]} className={cn('flex', colors[props.verdict], props.solid && 'rounded-full bg-card p-0.5')}>
      <Icon className='size-3' aria-label={verdictLabel[props.verdict]} />
    </span>
  )
}
