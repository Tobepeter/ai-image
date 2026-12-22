import { useRef, useState, type ReactNode } from 'react'
import { Eraser, ImagePlus, LoaderCircle, Undo2 } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { BrushLayer, strokesToMask, type Stroke } from '@/components/brush-layer'
import { CompareStage } from '@/components/compare-stage'
import { LabChoice } from '@/components/lab-choice'
import { LabPanel } from '@/components/lab-panel'
import { KindMarks } from '@/components/model-kind'
import { ThumbGrid } from '@/components/thumb-grid'
import { detext, editingCategories } from '@/data/editing'
import { abilities } from '@/data/editing-abilities'
import type { Img } from '@/data/editing-image'
import { cn } from '@/lib/utils'
import { rpc } from '@/lib/rpc'
import playground from '../../scripts/editing/playground.json'

const actions: Record<string, { label: string; models: Record<string, string>; prompt?: string }> = playground.actions
const firstAction = Object.keys(actions)[0]

// 画笔粗细，占图长边的比例
const brushes = [
  { id: '0.02', label: '细' },
  { id: '0.04', label: '中' },
  { id: '0.08', label: '粗' },
]

// 试一试：选动作、模型、图，直接调本机模型；只在 pnpm dev 下可用
export function EditPlayground(props: { header: ReactNode }) {
  // 动作、模型、样本记在 query 里，换动作时模型和样本回到默认
  const [search, setSearch] = useSearchParams()
  const action = actions[search.get('action')] ? search.get('action') : firstAction
  const model = search.get('model') ?? Object.keys(actions[action].models)[0]
  const samples = samplesOf(action)
  const sample = Number(search.get('sample') ?? 1)
  const [uploaded, setUploaded] = useState<Img>()
  const [prompt, setPrompt] = useState(() => actions[action].prompt ?? '')
  const image = uploaded ?? samples[sample - 1] ?? samples[0]
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [brush, setBrush] = useState('0.04')
  const erasing = action === 'erase'
  const [result, setResult] = useState<RunResult>()
  const [state, setState] = useState<'idle' | 'running' | 'error'>('idle')
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const upload = useRef<HTMLInputElement>(null)

  function patch(next: Record<string, string>) {
    setSearch(next, { replace: true })
    setResult(undefined)
  }
  const pickAction = (id: string) => {
    setPrompt(actions[id].prompt ?? '')
    setStrokes([])
    patch(id === firstAction ? {} : { action: id })
  }
  const pickModel = (id: string) => patch({ ...Object.fromEntries(search), model: id })
  const pickSample = (id: string) => {
    if (id === 'upload') return
    setUploaded(undefined)
    setStrokes([])
    patch({ ...Object.fromEntries(search), sample: String(samples.findIndex(item => item.src === id) + 1) })
  }

  function pickFile(file: File) {
    const reader = new FileReader()
    reader.onload = () => {
      const src = String(reader.result)
      const probe = new Image()
      probe.onload = () => setUploaded({ src, width: probe.naturalWidth, height: probe.naturalHeight })
      probe.src = src
    }
    reader.readAsDataURL(file)
    setStrokes([])
    setResult(undefined)
  }

  async function run() {
    setState('running')
    setError('')
    try {
      setResult(await rpc<RunResult>('run', { action, model, image: image.src, prompt, mask: erasing ? strokesToMask(strokes, image) : undefined }))
      setState('idle')
    } catch (e) {
      setError((e as Error).message)
      setState('error')
    }
  }

  const thumbs = [...(uploaded ? [{ id: 'upload', label: '我的图', image: uploaded }] : []), ...samples.map((item, i) => ({ id: item.src, label: String(i + 1), image: item }))]

  return (
    <>
      <CompareStage
        panes={[
          erasing
            ? {
                id: 'input',
                label: strokes.length ? '输入' : '涂一下要删的地方',
                image,
                overlay: <BrushLayer image={image} strokes={strokes} size={Number(brush)} change={setStrokes} />,
              }
            : { id: 'input', label: '输入', image: result?.input ?? image },
          {
            id: 'output',
            label: (
              <>
                <KindMarks name={actions[action].models[model]} />
                {result ? describe(result) : actions[action].models[model]}
              </>
            ),
            image: result?.output,
          },
        ]}
        className={cn(dragging && 'ring-2 ring-primary ring-inset')}
        onDragOver={e => (e.preventDefault(), setDragging(true))}
        onDragLeave={() => setDragging(false)}
        onDrop={e => {
          e.preventDefault()
          setDragging(false)
          const file = e.dataTransfer.files[0]
          if (file?.type.startsWith('image/')) pickFile(file)
        }}
      />
      <LabPanel
        header={props.header}
        footer={
          <Button disabled={state === 'running' || (erasing && !strokes.length)} onClick={run}>
            {state === 'running' ? <LoaderCircle className='motion-safe:animate-spin' /> : null}
            {state === 'running' ? '运行中' : '运行'}
          </Button>
        }
      >
        <LabChoice label='想做什么' value={action} options={Object.entries(actions).map(([id, item]) => ({ id, label: item.label }))} change={pickAction} />
        <ThumbGrid value={uploaded ? 'upload' : image.src} change={pickSample} items={thumbs}>
          <button
            type='button'
            onClick={() => upload.current.click()}
            className='grid aspect-square cursor-pointer place-content-center justify-items-center gap-1 rounded-md border border-dashed text-xs text-muted-foreground hover:bg-muted'
          >
            <ImagePlus className='size-4' />
            上传
          </button>
        </ThumbGrid>
        <input ref={upload} type='file' accept='image/*' hidden onChange={e => e.target.files?.[0] && pickFile(e.target.files[0])} />
        <LabChoice label='模型' value={model} options={Object.entries(actions[action].models).map(([id, label]) => ({ id, label, icon: <KindMarks compact name={label} /> }))} change={pickModel} />
        {erasing ? (
          <>
            <LabChoice label='画笔' value={brush} options={brushes} change={setBrush} />
            <div className='grid grid-cols-2 gap-2'>
              <Button size='sm' variant='outline' disabled={!strokes.length} onClick={() => setStrokes(strokes.slice(0, -1))}>
                <Undo2 />
                撤销一笔
              </Button>
              <Button size='sm' variant='outline' disabled={!strokes.length} onClick={() => setStrokes([])}>
                <Eraser />
                清空
              </Button>
            </div>
          </>
        ) : null}
        {actions[action].prompt !== undefined ? (
          <div className='grid gap-2'>
            指令
            <Textarea aria-label='指令' value={prompt} onChange={e => setPrompt(e.target.value)} />
          </div>
        ) : null}
        {state === 'error' ? (
          <Alert variant='destructive'>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
      </LabPanel>
    </>
  )
}

// 每个动作的样本：取看板里已有的测试图
function samplesOf(action: string) {
  // 先放真实照片里的东西，再放字幕、水印
  if (action === 'erase') {
    const { cases } = abilities.find(ability => ability.id === 'erase')
    return [...cases.slice(6, 8), ...cases.slice(0, 4)].map(item => item.input)
  }
  if (action === 'detext' || action === 'instruct') return detext.rows.slice(0, 6).map(row => row.input)
  return editingCategories.find(category => category.id === action).rows.map(row => row.input)
}

function describe(result: RunResult) {
  const parts = [`${result.output.width}×${result.output.height}`, `${result.ms}ms`]
  if (result.load_ms) parts.push(`加载 ${(result.load_ms / 1000).toFixed(1)}s`)
  if (result.chars !== undefined) parts.push(`${result.chars} 个字`)
  return parts.join(' · ')
}

type RunResult = { input: Img; output: Img; ms: number; load_ms: number; chars?: number }
