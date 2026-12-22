import { useRef, useState, type ReactNode } from 'react'
import { ImagePlus, LoaderCircle } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { CompareStage } from '@/components/compare-stage'
import { LabChoice } from '@/components/lab-choice'
import { LabPanel } from '@/components/lab-panel'
import { KindMarks } from '@/components/model-kind'
import { RateField } from '@/components/rate-field'
import { ThumbGrid } from '@/components/thumb-grid'
import { detext, editingCategories } from '@/data/editing'
import type { Img } from '@/data/editing-image'
import { cn } from '@/lib/utils'
import { rpc } from '@/lib/rpc'
import playground from '../../scripts/editing/playground.json'

const actions: Record<string, { label: string; models: Record<string, string>; prompt?: string }> = playground.actions

// 试一试：选动作、模型、图，直接调本机模型；只在 pnpm dev 下可用
export function EditPlayground(props: { header: ReactNode }) {
  // 动作、模型、样本记在 query 里，换动作时模型和样本回到默认
  const [search, setSearch] = useSearchParams()
  const action = actions[search.get('action')] ? search.get('action') : 'detext'
  const model = search.get('model') ?? Object.keys(actions[action].models)[0]
  const samples = samplesOf(action)
  const sample = Number(search.get('sample') ?? 1)
  const [uploaded, setUploaded] = useState<Img>()
  const [prompt, setPrompt] = useState(() => actions[action].prompt ?? '')
  const image = uploaded ?? samples[sample - 1] ?? samples[0]
  const [result, setResult] = useState<RunResult>()
  const [rateId, setRateId] = useState('') // 这次结果记到哪条打分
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
    patch(id === 'detext' ? {} : { action: id })
  }
  const pickModel = (id: string) => patch({ ...Object.fromEntries(search), model: id })
  const pickSample = (id: string) => {
    if (id === 'upload') return
    setUploaded(undefined)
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
    setResult(undefined)
  }

  async function run() {
    setState('running')
    setError('')
    try {
      setResult(await rpc<RunResult>('run', { action, model, image: image.src, prompt }))
      // 看结果里有同一张、同一模型的就算同一条；自己传的图、自己写的指令每次单独记，不留图
      setRateId(uploaded || action === 'instruct' ? `try-${Date.now()}` : action === 'detext' ? detext.rows[samples.indexOf(image)].name : String(samples.indexOf(image) + 1))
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
          { id: 'input', label: '输入', image: result?.input ?? image },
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
          <Button disabled={state === 'running'} onClick={run}>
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
        {actions[action].prompt !== undefined ? (
          <div className='grid gap-2'>
            指令
            <Textarea aria-label='指令' value={prompt} onChange={e => setPrompt(e.target.value)} />
          </div>
        ) : null}
        {result ? <RateField topic={action} id={rateId} methods={[{ id: action === 'detext' ? 'detext' : model, label: actions[action].models[model] }]} /> : null}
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
