import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'

// 一笔：坐标按图宽高的 0–1 记，粗细按长边的比例记，换尺寸不走样
export type Stroke = { size: number; points: [number, number][] }

// 盖在图上的画笔层：涂过的地方半透明标出来
export function BrushLayer(props: BrushLayerProps) {
  const { strokes, size, change } = props
  const canvas = useRef<HTMLCanvasElement>(null)
  const cursor = useRef<HTMLDivElement>(null)
  // 正在画的这一笔先留在本层，抬手才交出去
  const [live, setLive] = useState<Stroke>()
  const { width, height } = canvasSize(props.image)

  useLayoutEffect(() => {
    const ctx = canvas.current.getContext('2d')
    ctx.clearRect(0, 0, width, height)
    drawStrokes(ctx, live ? [...strokes, live] : strokes, getComputedStyle(canvas.current).color)
  }, [strokes, live, width, height])

  const pointOf = (event: PointerEvent): [number, number] => {
    const rect = canvas.current.getBoundingClientRect()
    return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height]
  }

  // 圆圈跟着指针走，直接改样式，不触发渲染
  const moveCursor = (event: PointerEvent) => {
    const rect = canvas.current.getBoundingClientRect()
    const [x, y] = pointOf(event)
    const diameter = size * Math.max(rect.width, rect.height)
    Object.assign(cursor.current.style, { display: 'block', left: `${x * 100}%`, top: `${y * 100}%`, width: `${diameter}px`, height: `${diameter}px` })
  }

  const finish = () => {
    if (!live) return
    change([...strokes, live])
    setLive(undefined)
  }

  return (
    <div className='absolute inset-0 overflow-hidden rounded-md'>
      <canvas
        ref={canvas}
        width={width}
        height={height}
        aria-label='涂抹要删的地方'
        className='size-full cursor-none touch-none text-red-500 opacity-60'
        onPointerDown={event => {
          if (event.button) return
          event.currentTarget.setPointerCapture(event.pointerId)
          moveCursor(event)
          setLive({ size, points: [pointOf(event)] })
        }}
        onPointerMove={event => {
          moveCursor(event)
          const point = pointOf(event)
          setLive(prev => prev && { ...prev, points: [...prev.points, point] })
        }}
        onPointerLeave={() => (cursor.current.style.display = 'none')}
        onPointerUp={finish}
        onPointerCancel={finish}
      />
      <div ref={cursor} className='pointer-events-none absolute hidden -translate-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.6)]' />
    </div>
  )
}

export type BrushLayerProps = {
  image: { width: number; height: number }
  strokes: Stroke[]
  size: number // 画笔粗细，占长边的比例
  change: (strokes: Stroke[]) => void
}

// 涂过的地方转成黑底白色的遮罩图
export function strokesToMask(strokes: Stroke[], image: { width: number; height: number }) {
  const canvas = Object.assign(document.createElement('canvas'), canvasSize(image))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  drawStrokes(ctx, strokes, '#fff')
  return canvas.toDataURL('image/png')
}

function drawStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[], color: string) {
  const { width, height } = ctx.canvas
  Object.assign(ctx, { strokeStyle: color, fillStyle: color, lineCap: 'round', lineJoin: 'round' })
  for (const stroke of strokes) {
    ctx.lineWidth = stroke.size * Math.max(width, height)
    ctx.beginPath()
    const [first] = stroke.points
    ctx.moveTo(first[0] * width, first[1] * height)
    for (const [x, y] of stroke.points) ctx.lineTo(x * width, y * height)
    ctx.stroke()
    // 只点一下时线长为零画不出来，起点补个圆
    ctx.beginPath()
    ctx.arc(first[0] * width, first[1] * height, ctx.lineWidth / 2, 0, Math.PI * 2)
    ctx.fill()
  }
}

// 画布长边 1024，和模型处理的尺寸一致
function canvasSize(image: { width: number; height: number }) {
  const scale = 1024 / Math.max(image.width, image.height)
  return { width: Math.round(image.width * scale), height: Math.round(image.height * scale) }
}
