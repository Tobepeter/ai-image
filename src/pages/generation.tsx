import { CompareStage } from '@/components/compare-stage'
import { LabChoice } from '@/components/lab-choice'
import { LabField } from '@/components/lab-field'
import { LabPanel } from '@/components/lab-panel'
import { KindMarks } from '@/components/model-kind'
import { ThumbGrid } from '@/components/thumb-grid'
import { Button } from '@/components/ui/button'
import { VerdictMark } from '@/components/verdict-icon'
import { genCases, genPick } from '@/data/generation'
import { useQuery, useTab } from '@/lib/route'

// 生图：同一句话，几个模型并排
export function GenerationPage() {
  const [tab, setTab] = useTab(genCases[0].id)
  const [show, setShow] = useQuery('show', '')
  const curr = genCases.find(item => item.id === tab) ?? genCases[0]
  const wanted = curr.outputs.filter(item => show.split(',').includes(item.id))
  const shown = wanted.length ? wanted : curr.outputs
  const all = shown.length === curr.outputs.length

  return (
    <>
      <CompareStage
        panes={shown.map(item => ({
          id: item.id,
          label: (
            <>
              <KindMarks name={item.name} />
              <span className='text-foreground'>{item.name}</span>
              {item.verdict ? <VerdictMark verdict={item.verdict} /> : null}
              {Math.round(item.ms / 1000)} 秒
            </>
          ),
          image: item.image,
        }))}
      />
      <LabPanel>
        <LabField label='用哪个'>{genPick}</LabField>
        <ThumbGrid value={curr.id} change={setTab} items={genCases.flatMap(item => (item.outputs.length ? { id: item.id, label: item.name, image: item.outputs[0].image } : []))} />
        <LabField label='提示词'>{curr.prompt}</LabField>
        <LabChoice
          label='对比'
          multiple
          value={shown.map(item => item.id)}
          options={curr.outputs.map(item => ({ id: item.id, label: item.name, icon: <KindMarks compact name={item.name} /> }))}
          change={ids => setShow(ids.length === curr.outputs.length ? '' : ids.join(','))}
          action={
            all ? null : (
              <Button size='xs' variant='ghost' onClick={() => setShow('')}>
                全部
              </Button>
            )
          }
        />
        {shown.length === 1 && shown[0].note ? <LabField label='效果'>{shown[0].note}</LabField> : null}
      </LabPanel>
    </>
  )
}
