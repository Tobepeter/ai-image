import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { ImageFrame } from '@/components/common/image-frame/image-frame'
import type { Img } from '@/data/editing-image'
import { fileUrl } from '@/lib/file'
import { cn } from '@/lib/utils'

export type Pane = { id: string; label: ReactNode; image?: Img }

// 中间画面：几张图分屏对照，按图的比例挑排法，让每张都尽量大；点图预览可左右切换
export function CompareStage(props: ComponentProps<'section'> & { panes: Pane[] }) {
  const { panes, className, children, ...rest } = props
  const host = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState({ width: 1, height: 1 })
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setArea(entry.contentRect))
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
            <div className='flex h-10 shrink-0 items-center justify-center'>
              <span className='flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-0.5 text-xs whitespace-nowrap text-muted-foreground'>{pane.label}</span>
            </div>
            <div className='min-h-0 flex-1 px-3 pb-3'>{pane.image ? <FitImage image={pane.image} index={shown.indexOf(pane)} items={items} /> : null}</div>
          </div>
        ))}
      </div>
      {children}
    </section>
  )
}

// 试每种列数，取图能显示得够大的里列数最多的：左右并排好对照，差不多大时不上下叠
function bestCols(panes: Pane[], area: { width: number; height: number }) {
  const ratios = panes.filter(pane => pane.image).map(pane => pane.image.width / pane.image.height)
  const ratio = ratios.reduce((sum, value) => sum + value, 0) / ratios.length
  // 每种列数下图的宽度，减去名牌和留白
  const widths = panes.map((_, i) => Math.min(area.width / (i + 1) - 24, (area.height / Math.ceil(panes.length / (i + 1)) - 52) * ratio))
  const enough = Math.max(...widths) * 0.75
  return widths.findLastIndex(width => width >= enough) + 1 || 1
}

// 按原比例显示的大图，点开预览
function FitImage(props: { image: Img; index: number; items: { src: string; width: number; height: number }[] }) {
  const { width, height } = props.image
  return (
    // CUSTOM: 外框按尺寸做容器查询，图取宽、高里更紧的一边，不裁不拉伸
    <div className='flex size-full items-center justify-center' style={{ containerType: 'size' }}>
      <div style={{ aspectRatio: `${width} / ${height}`, width: `min(100cqw, 100cqh * ${width / height})` }}>
        <ImageFrame src={fileUrl(props.image.src)} alt='' width={width} height={height} fit='contain' className='size-full rounded-md' previewGroup={{ index: props.index, items: props.items }} />
      </div>
    </div>
  )
}
