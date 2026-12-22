import { Apple, Sigma, Sparkles, Target } from 'lucide-react'
import { kindLabel, kindsOf, type ModelKind } from '@/data/model-kind'
import { cn } from '@/lib/utils'

const styles = {
  special: { icon: Target, color: 'text-sky-600 dark:text-sky-400' },
  general: { icon: Sparkles, color: 'text-violet-600 dark:text-violet-400' },
  system: { icon: Apple, color: 'text-emerald-600 dark:text-emerald-400' },
  algo: { icon: Sigma, color: 'text-amber-600 dark:text-amber-400' },
}

// 类型标记：图标 + 中文；compact 只留图标，放按钮里
export function KindMark(props: { kind: ModelKind; compact?: boolean }) {
  const { icon: Icon, color } = styles[props.kind]
  const label = kindLabel[props.kind]
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 text-xs font-normal', color)} title={label}>
      <Icon className='size-3.5' role='img' aria-label={props.compact ? label : undefined} aria-hidden={!props.compact} />
      {props.compact ? null : label}
    </span>
  )
}

// 按模型名给出它的类型标记
export function KindMarks(props: { name: string; compact?: boolean }) {
  return kindsOf(props.name).map(kind => <KindMark key={kind} kind={kind} compact={props.compact} />)
}
