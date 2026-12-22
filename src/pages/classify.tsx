import { CompareStage } from '@/components/compare-stage'
import { LabField } from '@/components/lab-field'
import { LabPanel } from '@/components/lab-panel'
import { ResultList } from '@/components/result-list'
import { ThumbGrid } from '@/components/thumb-grid'
import { Badge } from '@/components/ui/badge'
import { visionShot } from '@/data/apple-vision'
import { classifyRuns, classifySamples } from '@/data/classify'
import { picks } from '@/data/picks'
import { useQuery } from '@/lib/route'

// 分类：一张图，各模型分到哪一类
export function ClassifyPage() {
  const [file, setFile] = useQuery('case', classifySamples[0].file)
  const curr = classifySamples.find(sample => sample.file === file) ?? classifySamples[0]
  const results = curr.results.map((result, i) => ({
    id: classifyRuns[i].name,
    name: classifyRuns[i].name,
    meta: (
      <>
        {classifyRuns[i].ms}ms
        <Badge variant={result.hit ? 'secondary' : 'destructive'}>{result.category || '没给类别'}</Badge>
      </>
    ),
  }))
  const apple = { id: 'apple', name: 'Apple Vision 标签', meta: curr.apple.map(label => <Badge key={label} variant='outline' children={label} />) }

  return (
    <>
      <CompareStage
        panes={[
          { id: 'input', label: `答案：${curr.truth.join('、')}`, image: visionShot(curr) },
          { id: 'output', label: '各模型分到哪类', content: <ResultList items={[...results, apple]} /> },
        ]}
      />
      <LabPanel>
        <LabField label='用哪个'>{picks.classify}</LabField>
        <ThumbGrid value={curr.file} change={setFile} items={classifySamples.map(sample => ({ id: sample.file, label: sample.truth[0], image: visionShot(sample) }))} />
      </LabPanel>
    </>
  )
}
