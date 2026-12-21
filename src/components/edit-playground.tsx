import { useRef, useState, type PropsWithChildren } from 'react'
import { Upload } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { fitGrid, ImageCard } from '@/components/edit-compare'
import { detext, editingCategories } from '@/data/editing'
import type { Img } from '@/data/editing-image'
import { fileUrl } from '@/lib/file'
import { cn } from '@/lib/utils'
import { rpc } from '@/lib/rpc'
import playground from '../../scripts/editing/playground.json'

const actions: Record<string, { label: string; models: Record<string, string>; prompt?: string }> = playground.actions

// 试一试：选动作、模型、图，直接调本机模型；只在 pnpm dev 下可用
export function EditPlayground() {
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
  const pickSample = (i: number) => {
    setUploaded(undefined)
    patch({ ...Object.fromEntries(search), sample: String(i + 1) })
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
      setState('idle')
    } catch (e) {
      setError((e as Error).message)
      setState('error')
    }
  }

  const items = result ? [result.input, result.output].map(toItem) : [toItem(image)]

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-4'>
      {/* 动作 / 模型 / 图 */}
      <Row label='动作'>
        {Object.entries(actions).map(([id, item]) => (
          <Button key={id} size='sm' variant={id === action ? 'secondary' : 'ghost'} onClick={() => pickAction(id)}>
            {item.label}
          </Button>
        ))}
      </Row>
      <Row label='模型'>
        {Object.entries(actions[action].models).map(([id, name]) => (
          <Button key={id} size='sm' variant={id === model ? 'secondary' : 'ghost'} onClick={() => pickModel(id)}>
            {name}
          </Button>
        ))}
      </Row>
      {actions[action].prompt !== undefined ? (
        <Row label='指令'>
          <Input className='max-w-3xl flex-1' value={prompt} onChange={e => setPrompt(e.target.value)} />
        </Row>
      ) : null}
      <Row label='样本'>
        {samples.map((item, i) => (
          <Button key={item.src} size='sm' variant={item.src === image.src ? 'secondary' : 'ghost'} onClick={() => pickSample(i)}>
            {i + 1}
          </Button>
        ))}
        <Button size='sm' className='ml-auto min-w-20' disabled={state === 'running'} onClick={run}>
          {state === 'running' ? '运行中…' : '运行'}
        </Button>
      </Row>

      {state === 'error' ? (
        <Alert variant='destructive'>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {/* 结果：输入、输出大图并排 */}
      <div className={cn(fitGrid, 'lg:grid-cols-2')}>
        {/* 输入：上传按钮在卡上，也能直接把图拖进来 */}
        <ImageCard
          className={cn(dragging && 'ring-2 ring-primary')}
          onDragOver={e => (e.preventDefault(), setDragging(true))}
          onDragLeave={() => setDragging(false)}
          onDrop={e => {
            e.preventDefault()
            setDragging(false)
            const file = e.dataTransfer.files[0]
            if (file?.type.startsWith('image/')) pickFile(file)
          }}
          label='输入'
          description={`${(result?.input ?? image).width}×${(result?.input ?? image).height}`}
          action={
            <>
              <Button size='sm' variant='outline' onClick={() => upload.current.click()}>
                <Upload />
                上传图片
              </Button>
              <input ref={upload} type='file' accept='image/*' hidden onChange={e => e.target.files?.[0] && pickFile(e.target.files[0])} />
            </>
          }
          image={result?.input ?? image}
          index={0}
          items={items}
        />
        <ImageCard label={actions[action].models[model]} description={result ? describe(result) : null} image={result?.output} index={1} items={items} />
      </div>
    </div>
  )
}

function Row(props: PropsWithChildren<{ label: string }>) {
  return (
    <div className='flex flex-wrap items-center gap-2'>
      <span className='w-10 text-muted-foreground'>{props.label}</span>
      {props.children}
    </div>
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

function toItem(image: Img) {
  return { src: fileUrl(image.src), width: image.width, height: image.height }
}

type RunResult = { input: Img; output: Img; ms: number; load_ms: number; chars?: number }
