import type { ReactNode } from 'react'

// 右栏的一行说明：小标题 + 一句话，太长收成三行
export function LabField(props: { label: ReactNode; children: string }) {
  return (
    <div className='grid gap-1'>
      <div className='flex items-center justify-between gap-2'>{props.label}</div>
      <p className='line-clamp-3 text-xs leading-5 text-muted-foreground' title={props.children}>
        {props.children}
      </p>
    </div>
  )
}
