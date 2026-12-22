import type { ReactNode } from 'react'
import type { Img } from '@/data/editing-image'
import { fileUrl } from '@/lib/file'

// 选图：缩略图宫格，名字压在图上，角上可放标记
export function ThumbGrid(props: { items: { id: string; label: string; image: Img; mark?: ReactNode }[]; value: string; change: (id: string) => void; children?: ReactNode }) {
  return (
    <div className='grid grid-cols-4 gap-1.5' role='group' aria-label='图片'>
      {props.children}
      {props.items.map(item => (
        <button
          key={item.id}
          type='button'
          aria-pressed={item.id === props.value}
          title={item.label}
          onClick={() => props.change(item.id)}
          className='relative aspect-square cursor-pointer overflow-hidden rounded-md border bg-muted aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary'
        >
          <img src={fileUrl(item.image.src)} alt={item.label} className='size-full object-cover' />
          <span className='absolute inset-x-0 bottom-0 truncate bg-black/55 px-1 py-0.5 text-center text-[10px] text-white'>{item.label}</span>
          {item.mark ? <span className='absolute top-1 right-1'>{item.mark}</span> : null}
        </button>
      ))}
    </div>
  )
}
