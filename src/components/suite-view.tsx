import { CompareStage } from '@/components/compare-stage'
import { LabField } from '@/components/lab-field'
import { LabPanel } from '@/components/lab-panel'
import { ThumbGrid } from '@/components/thumb-grid'
import { VerdictIcon, VerdictMark } from '@/components/verdict-icon'
import type { Shot } from '@/data/shot'
import type { Verdict } from '@/data/verdict'
import { useTab } from '@/lib/route'

export type Suite = { id: string; name: string; verdict: Verdict; issue?: string; items: Shot[] }

// 成套出图：右栏选一套，中间铺开这套的全部图
export function SuiteView(props: { pick: string; suites: Suite[]; pixel?: boolean }) {
  const [tab, setTab] = useTab(props.suites[0].id)
  const curr = props.suites.find(suite => suite.id === tab) ?? props.suites[0]

  return (
    <>
      <CompareStage panes={curr.items.map((image, i) => ({ id: String(i), image, pixel: props.pixel }))} />
      <LabPanel>
        <LabField label='用哪个'>{props.pick}</LabField>
        <ThumbGrid
          value={curr.id}
          change={setTab}
          pixel={props.pixel}
          items={props.suites.map(suite => ({
            id: suite.id,
            label: suite.name,
            image: suite.items[0],
            mark: suite.verdict === 'ok' || suite.verdict === 'weak' ? <VerdictMark verdict={suite.verdict} solid /> : null,
          }))}
        />
        <LabField
          label={
            <>
              {curr.name}
              <VerdictIcon verdict={curr.verdict} />
            </>
          }
        >
          {curr.issue ?? '没有明显问题'}
        </LabField>
      </LabPanel>
    </>
  )
}
