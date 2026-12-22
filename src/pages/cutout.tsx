import { CompareStage } from '@/components/compare-stage'
import { LabChoice } from '@/components/lab-choice'
import { LabField } from '@/components/lab-field'
import { LabPanel } from '@/components/lab-panel'
import { KindMarks } from '@/components/model-kind'
import { Button } from '@/components/ui/button'
import { VerdictMark } from '@/components/verdict-icon'
import { cutoutInput, cutoutMethods } from '@/data/postprocess'
import { useQuery } from '@/lib/route'

// 去背景：同一张图，四种方法
export function CutoutPage() {
  const best = cutoutMethods[0].id
  const [show, setShow] = useQuery('show', best)
  const wanted = cutoutMethods.filter(method => show.split(',').includes(method.id))
  const shown = wanted.length ? wanted : cutoutMethods.slice(0, 1)
  const all = shown.length === cutoutMethods.length

  return (
    <>
      <CompareStage
        panes={[
          { id: 'input', label: '输入', image: cutoutInput },
          ...shown.map(method => ({
            id: method.id,
            label: (
              <>
                <KindMarks name={method.name} />
                <span className='text-foreground'>{method.name}</span>
                <VerdictMark verdict={method.verdict} />
              </>
            ),
            image: method.shot,
          })),
        ]}
      />
      <LabPanel>
        <LabField label='用哪个'>像素图用纯色抠除，模型只做补救</LabField>
        <LabChoice
          label='对比'
          multiple
          value={shown.map(method => method.id)}
          options={cutoutMethods.map(method => ({ id: method.id, label: method.name, icon: <KindMarks compact name={method.name} /> }))}
          change={ids => setShow(ids.join(',') || best)}
          action={
            <Button size='xs' variant='ghost' onClick={() => setShow(all ? best : cutoutMethods.map(method => method.id).join(','))}>
              {all ? '只看最好' : '全部'}
            </Button>
          }
        />
        {shown.length === 1 && shown[0].issue ? <LabField label='问题'>{shown[0].issue}</LabField> : null}
      </LabPanel>
    </>
  )
}
