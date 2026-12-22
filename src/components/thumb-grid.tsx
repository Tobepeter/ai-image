import type { ReactNode } from 'react'
import { fileUrl } from '@/lib/file'
import { cn } from '@/lib/utils'

// 选图：缩略图宫格，名字压在图上，角上可放标记
export function ThumbGrid(props: ThumbGridProps) {
  return (
    <div className={cn('grid gap-1.5', props.wide ? 'grid-cols-3' : 'grid-cols-4')} role='group' aria-label='图片'>
      {props.children}
      {props.items.map(item => (
        <button
          key={item.id}
          type='button'
          aria-pressed={item.id === props.value}
          title={item.label}
          onClick={() => props.change(item.id)}
          className={cn(
            'relative cursor-pointer overflow-hidden rounded-md border bg-muted aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary',
            props.wide ? 'aspect-video' : 'aspect-square'
          )}
        >
          <img
            src={fileUrl(item.image.src)}
            alt={item.label}
            loading={props.wide ? 'lazy' : undefined}
            decoding={props.wide ? undefined : 'sync'}
            className={cn('size-full object-cover', props.pixel && 'pixelated')}
          />
          <span className='absolute inset-x-0 bottom-0 truncate bg-black/55 px-1 py-0.5 text-center text-[10px] text-white'>{item.label}</span>
          {item.mark ? <span className='absolute top-1 right-1'>{item.mark}</span> : null}
        </button>
      ))}
    </div>
  )
}

export type ThumbGridProps = {
  items: { id: string; label: string; image: { src: string }; mark?: ReactNode }[]
  value: string
  change: (id: string) => void
  wide?: boolean // 视频帧：16:9，张数多，滚到才加载
  pixel?: boolean
  children?: ReactNode // 排在最前面的格子，如上传
}
