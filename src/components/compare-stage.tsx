import { useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { ImageFrame } from '@/components/common/image-frame/image-frame'
import type { Shot } from '@/data/shot'
import { fileUrl } from '@/lib/file'
import { useSettled } from '@/lib/settled'
import { cn } from '@/lib/utils'

export type Pane = {
  id: string
  label?: ReactNode
  image?: Shot
  pixel?: boolean // 像素图放大不糊
  content?: ReactNode // 不放图，放文字结果
  overlay?: ReactNode // 盖在图上，正好和图一样大，如画笔
}

// 中间画面：几格分屏对照，按图的比例挑排法，让每张都尽量大；点图预览可左右切换
export function CompareStage(props: ComponentProps<'section'> & { panes: Pane[] }) {
  const { panes: nextPanes, className, children, ...rest } = props
  const panes = useSettled(
    nextPanes,
    nextPanes.flatMap(pane => pane.image?.src ?? [])
  )
  const host = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState({ width: 0, height: 0 })
  // 绘制前先量好，第一帧就是最终排法
  useLayoutEffect(() => {
    const measure = () => setArea({ width: host.current.clientWidth, height: host.current.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(host.current)
    return () => observer.disconnect()
  }, [])

  const cols = bestCols(panes, area)
  const shown = panes.filter(pane => pane.image)
  const items = shown.map(pane => ({ src: fileUrl(pane.image.src), width: pane.image.width, height: pane.image.height }))

  return (
    <section className={cn('relative min-h-0 min-w-0 flex-1', className)} {...rest}>
      {/* 每格描边当分隔线，空格子不留色块 */}
      <div ref={host} className='grid size-full auto-rows-fr gap-px overflow-hidden' style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {panes.map(pane => (
          <div key={pane.id} className='relative flex min-h-0 min-w-0 flex-col outline outline-border'>
            {pane.label ? (
              <div className='flex h-10 shrink-0 items-center justify-center'>
                <span className='flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-0.5 text-xs whitespace-nowrap text-muted-foreground'>{pane.label}</span>
              </div>
            ) : null}
            {pane.content ? (
              <div className='min-h-0 flex-1 overflow-y-auto px-4 pb-4'>{pane.content}</div>
            ) : (
              <div className={cn('min-h-0 flex-1 px-3 pb-3', !pane.label && 'pt-3')}>{pane.image ? <FitImage key={pane.image.src} pane={pane} index={shown.indexOf(pane)} items={items} /> : null}</div>
            )}
          </div>
        ))}
      </div>
      {children}
    </section>
  )
}

// 试每种列数，取图的总面积够大的里列数最多的：左右并排好对照，差不多大时不上下叠
function bestCols(panes: Pane[], area: { width: number; height: number }) {
  // 两格：够宽就固定左右，切来切去方向不变
  if (panes.length === 2 && area.width >= 640) return 2
  if (panes.some(pane => pane.content)) return 1
  const ratios = panes.filter(pane => pane.image).map(pane => pane.image.width / pane.image.height)
  const sizes = panes.map((_, i) => {
    // 一格里能放图的宽高，减去名牌和留白
    const width = Math.max(area.width / (i + 1) - 24, 1)
    const height = Math.max(area.height / Math.ceil(panes.length / (i + 1)) - 52, 1)
    return ratios.reduce((sum, ratio) => sum + Math.min(width, height * ratio) ** 2 / ratio, 0)
  })
  const enough = Math.max(...sizes) * 0.56
  return sizes.findLastIndex(size => size >= enough) + 1 || 1
}

// 按原比例显示的大图，点开预览
function FitImage(props: { pane: Pane; index: number; items: { src: string; width: number; height: number }[] }) {
  const { width, height, src } = props.pane.image
  return (
    // CUSTOM: 外框按尺寸做容器查询，图取宽、高里更紧的一边，不裁不拉伸
    <div className='flex size-full items-center justify-center' style={{ containerType: 'size' }}>
      <div className='relative' style={{ aspectRatio: `${width} / ${height}`, width: `min(100cqw, 100cqh * ${width / height})` }}>
        {/* 图已经提前下好：同步解码、占位就用原图，不闪骨架 */}
        <ImageFrame
          src={fileUrl(src)}
          placeholderSrc={fileUrl(src)}
          decoding='sync'
          alt=''
          width={width}
          height={height}
          fit='contain'
          className='size-full rounded-md bg-transparent'
          imageClassName={props.pane.pixel ? 'pixelated' : undefined}
          previewGroup={{ index: props.index, items: props.items }}
        />
        {props.pane.overlay}
      </div>
    </div>
  )
}
