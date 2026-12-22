import type { ReactNode } from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export type LabChoiceProps = {
  label: string
  action?: ReactNode // 标题行右边的小按钮
  options: { id: string; label: string; icon?: ReactNode }[]
} & ({ multiple?: false; value: string; change: (value: string) => void } | { multiple: true; value: string[]; change: (value: string[]) => void })

// 平铺按钮组（单选、多选）：按名字宽度排、放不下换行，前面各行拉伸铺满；照 game-lab 的 LabChoice
export function LabChoice(props: LabChoiceProps) {
  const value = props.multiple === true ? props.value : [props.value]
  function change(next: string[]) {
    if (props.multiple === true) props.change(next)
    else if (next[0]) props.change(next[0])
  }
  return (
    <div className='grid gap-2'>
      <div className='flex min-h-6 items-center justify-between gap-2'>
        {props.label}
        {props.action}
      </div>
      <ToggleGroup variant='outline' size='sm' spacing={1} className='w-full flex-wrap' aria-label={props.label} multiple={!!props.multiple} value={value} onValueChange={change}>
        {props.options.map(option => (
          <ToggleGroupItem
            key={option.id}
            value={option.id}
            className='max-w-full min-w-0 grow rounded-md px-2 text-xs font-normal text-muted-foreground aria-pressed:border-primary/40 aria-pressed:bg-primary/10 aria-pressed:text-foreground'
          >
            <span className='truncate'>{option.label}</span>
            {option.icon}
          </ToggleGroupItem>
        ))}
        {/* 占位：吃掉最后一行的剩余空间，最后一行的按钮不拉伸 */}
        <span aria-hidden className='h-0 shrink-0 grow-[1000] basis-0' />
      </ToggleGroup>
    </div>
  )
}
