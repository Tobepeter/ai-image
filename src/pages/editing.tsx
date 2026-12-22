import type { ReactNode } from 'react'
import { CompareStage } from '@/components/compare-stage'
import { EditPlayground } from '@/components/edit-playground'
import { LabChoice } from '@/components/lab-choice'
import { LabPanel } from '@/components/lab-panel'
import { ScoreSheet } from '@/components/score-sheet'
import { ThumbGrid } from '@/components/thumb-grid'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { VerdictMark } from '@/components/verdict-icon'
import { abilities, type Ability } from '@/data/editing-abilities'
import type { Img } from '@/data/editing-image'
import { useQuery, useTab } from '@/lib/route'

// 图片编辑：中间看图对照，右栏选能力、图、模型；试一试是同一布局换成现跑
export function EditingPage() {
  const [tab, setTab] = useTab(abilities[0].id)
  const ability = abilities.find(item => item.id === tab) ?? abilities[0]
  const mode = tab === 'playground' ? 'playground' : 'results'
  const header = (
    <Tabs value={mode} onValueChange={value => setTab(value === 'playground' ? value : abilities[0].id)}>
      <TabsList className='w-full'>
        <TabsTrigger value='results'>看结果</TabsTrigger>
        <TabsTrigger value='playground'>试一试</TabsTrigger>
      </TabsList>
    </Tabs>
  )
  if (mode === 'playground') return <EditPlayground header={header} />

  return (
    <AbilityView key={ability.id} ability={ability} header={header}>
      <LabChoice label='想做什么' value={ability.id} options={abilities} change={setTab} />
    </AbilityView>
  )
}

function AbilityView(props: { ability: Ability; header: ReactNode; children: ReactNode }) {
  const { ability } = props
  const [caseId, setCase] = useQuery('case', ability.cases[0].id)
  const curr = ability.cases.find(item => item.id === caseId) ?? ability.cases[0]

  // 看哪些输出：默认只看最好的；换图后没有的自动忽略
  const [show, setShow] = useQuery('show', '')
  const wanted = curr.outputs.filter(item => show.split(',').includes(item.id))
  const shown = wanted.length ? wanted : curr.outputs.filter(item => item.id === curr.pick)
  const all = shown.length === curr.outputs.length

  const panes = [
    { id: 'input', label: '输入', image: curr.input },
    ...curr.refs.map((image, i) => ({ id: `ref-${i}`, label: `参考图 ${i + 2}`, image })),
    ...shown.map(item => ({
      id: item.id,
      label: (
        <>
          {item.verdict ? <VerdictMark verdict={item.verdict} /> : null}
          <span className='text-foreground'>{item.label}</span>
          {seconds(item.image)}
        </>
      ),
      image: item.image,
    })),
  ]

  return (
    <>
      <CompareStage panes={panes} />
      <LabPanel header={props.header} footer={ability.category ? <ScoreSheet category={ability.category} /> : null}>
        {props.children}
        <Field label='用哪个'>{ability.pick}</Field>
        <ThumbGrid
          value={curr.id}
          change={setCase}
          items={ability.cases.map(item => ({
            id: item.id,
            label: item.label,
            image: item.input,
            // 只标没做好的
            mark: item.verdict === 'ok' || item.verdict === 'weak' ? <VerdictMark verdict={item.verdict} solid /> : null,
          }))}
        />
        {curr.outputs.length > 1 ? (
          <LabChoice
            label='对比'
            multiple
            value={shown.map(item => item.id)}
            options={curr.outputs.map(item => ({ id: item.id, label: item.label }))}
            change={ids => setShow(ids.join(','))}
            action={
              <Button size='xs' variant='ghost' onClick={() => setShow(all ? '' : curr.outputs.map(item => item.id).join(','))}>
                {all ? '只看最好' : '全部'}
              </Button>
            }
          />
        ) : null}
        {curr.prompt ? <Field label='指令'>{curr.prompt}</Field> : null}
        {/* 对比多个时不写评语，看图就行 */}
        {shown.length === 1 && shown[0].note ? <Field label='效果'>{shown[0].note}</Field> : null}
      </LabPanel>
    </>
  )
}

function Field(props: { label: string; children: string }) {
  return (
    <div className='grid gap-1'>
      {props.label}
      <p className='line-clamp-3 text-xs leading-5 text-muted-foreground' title={props.children}>
        {props.children}
      </p>
    </div>
  )
}

function seconds(image: Img) {
  const ms = image.scores?.ms
  if (typeof ms !== 'number') return null
  if (ms < 1000) return `${(ms / 1000).toFixed(2)} 秒`
  return ms < 60000 ? `${Math.round(ms / 1000)} 秒` : `${(ms / 60000).toFixed(1)} 分钟`
}
