import { CompareStage } from '@/components/compare-stage'
import { LabField } from '@/components/lab-field'
import { LabPanel } from '@/components/lab-panel'
import { ResultList } from '@/components/result-list'
import { Badge } from '@/components/ui/badge'
import { visionInput, visionRuns, visionTotal } from '@/data/vision'

// 本地识别模型：同一张图，认对几个、多快
export function VisionPage() {
  const results = visionRuns.map(run => ({
    id: run.model,
    name: run.model,
    meta: (
      <>
        {run.size} · {run.sec} 秒
        <Badge variant={run.hit === visionTotal ? 'secondary' : 'destructive'}>
          认对 {run.hit}/{visionTotal}
        </Badge>
      </>
    ),
    text: run.answer,
  }))

  return (
    <>
      <CompareStage
        panes={[
          { id: 'input', label: '输入', image: visionInput },
          { id: 'output', label: '各模型的回答', content: <ResultList items={results} /> },
        ]}
      />
      <LabPanel>
        <LabField label='用哪个'>Moondream2 全认对而且快，只拿来给素材起名</LabField>
      </LabPanel>
    </>
  )
}
