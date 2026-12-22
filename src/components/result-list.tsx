import type { ReactNode } from 'react'
import { KindMarks } from '@/components/model-kind'

// 画面旁边的文字结果：一行一个模型，右边放徽标或耗时，下面放原文
export function ResultList(props: { items: { id: string; name: string; meta?: ReactNode; text?: ReactNode }[] }) {
  return (
    <ul className='divide-y'>
      {props.items.map(item => (
        <li key={item.id} className='grid gap-1.5 py-3 text-sm'>
          <div className='flex items-center justify-between gap-3'>
            <span className='flex items-center gap-2 font-medium'>
              {item.name}
              <KindMarks name={item.name} />
            </span>
            <span className='flex shrink-0 flex-wrap items-center justify-end gap-1.5 text-xs text-muted-foreground'>{item.meta}</span>
          </div>
          {item.text ? <div className='leading-6 text-muted-foreground'>{item.text}</div> : null}
        </li>
      ))}
    </ul>
  )
}
