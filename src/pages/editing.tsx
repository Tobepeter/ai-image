import type { ReactNode } from 'react'
import { CompareStage } from '@/components/compare-stage'
import { EditPlayground } from '@/components/edit-playground'
import { LabChoice } from '@/components/lab-choice'
import { LabField } from '@/components/lab-field'
import { LabPanel } from '@/components/lab-panel'
import { KindMarks } from '@/components/model-kind'
import { RateField } from '@/components/rate-field'
import { ThumbGrid } from '@/components/thumb-grid'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { VerdictMark } from '@/components/verdict-icon'
import { abilities, type Ability } from '@/data/editing-abilities'
import type { Img } from '@/data/editing-image'
import { useQuery, useTab } from '@/lib/route'
import { useSettled } from '@/lib/settled'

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
    <AbilityView ability={ability} header={header}>
      <LabChoice label='想做什么' value={ability.id} options={abilities} change={setTab} />
    </AbilityView>
  )
}

function AbilityView(props: { ability: Ability; header: ReactNode; children: ReactNode }) {
  const [caseId, setCase] = useQuery('case', props.ability.cases[0].id)
  const [show, setShow] = useQuery('show', '')
  const next = pickView(props.ability, caseId, show)
  // 缩略图和大图都下好再换，整页一次换完
  const { ability, curr, shown } = useSettled(
    next,
    [...next.ability.cases.map(item => item.input), next.curr.input, ...next.curr.refs, ...next.shown.map(item => item.image)].map(image => image.src)
  )
  const all = shown.length === curr.outputs.length

  const panes = [
    { id: 'input', label: '输入', image: curr.input },
    ...curr.refs.map((image, i) => ({ id: `ref-${i}`, label: `参考图 ${i + 2}`, image })),
    ...shown.map(item => ({
      id: item.id,
      label: (
        <>
          <KindMarks name={item.label} />
          <span className='text-foreground'>{item.label}</span>
          {item.verdict ? <VerdictMark verdict={item.verdict} /> : null}
          {seconds(item.image)}
        </>
      ),
      image: item.image,
    })),
  ]

  return (
    <>
      <CompareStage panes={panes} />
      <LabPanel header={props.header}>
        {props.children}
        <LabField label='用哪个'>{ability.pick}</LabField>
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
            options={curr.outputs.map(item => ({ id: item.id, label: item.label, icon: <KindMarks compact name={item.label} /> }))}
            change={ids => setShow(ids.length === curr.outputs.length ? '' : ids.join(','))}
            action={
              <Button size='xs' variant='ghost' onClick={() => setShow(all ? 'best' : '')}>
                {all ? '只看最好' : '全部'}
              </Button>
            }
          />
        ) : null}
        <RateField topic={ability.id} id={curr.id} methods={shown.filter(item => item.id !== 'truth')} />
        {curr.prompt ? <LabField label='指令'>{curr.prompt}</LabField> : null}
        {/* 对比多个时不写评语，看图就行 */}
        {shown.length === 1 && shown[0].note ? <LabField label='效果'>{shown[0].note}</LabField> : null}
      </LabPanel>
    </>
  )
}

// 当前用例和要看的输出：默认全部，best 是只看最好；换图后没有的自动忽略
function pickView(ability: Ability, caseId: string, show: string) {
  const curr = ability.cases.find(item => item.id === caseId) ?? ability.cases[0]
  const ids = show === 'best' ? [curr.pick] : show.split(',')
  const wanted = curr.outputs.filter(item => ids.includes(item.id))
  const shown = wanted.length ? wanted : curr.outputs
  return { ability, curr, shown }
}

function seconds(image: Img) {
  const ms = image.scores?.ms
  if (typeof ms !== 'number') return null
  if (ms < 1000) return `${(ms / 1000).toFixed(2)} 秒`
  return ms < 60000 ? `${Math.round(ms / 1000)} 秒` : `${(ms / 60000).toFixed(1)} 分钟`
}
