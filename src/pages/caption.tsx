import { CompareStage } from '@/components/compare-stage'
import { LabChoice } from '@/components/lab-choice'
import { LabField } from '@/components/lab-field'
import { LabPanel } from '@/components/lab-panel'
import { KindMarks } from '@/components/model-kind'
import { RateField } from '@/components/rate-field'
import { ResultList } from '@/components/result-list'
import { ThumbGrid } from '@/components/thumb-grid'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { visionShot } from '@/data/apple-vision'
import { captionExamples, captionPicks, captionRuns, captionSamples } from '@/data/caption'
import { picks } from '@/data/picks'
import { useQuery } from '@/lib/route'

// 一句话描述：一张图，各模型怎么写；默认全部，可以只看三个候选
export function CaptionPage() {
  const candidates = captionPicks.map(pick => pick.id).join(',')
  const [file, setFile] = useQuery('case', captionExamples[0].file)
  const [show, setShow] = useQuery('show', '')
  const curr = captionSamples.find(sample => sample.file === file) ?? captionSamples[0]
  const ids = show ? show.split(',') : captionRuns.map(run => run.id)
  const all = ids.length === captionRuns.length
  const note = captionExamples.find(example => example.file === curr.file)?.note

  const results = captionRuns
    .map((run, i) => ({ run, result: curr.results[i] }))
    .filter(item => ids.includes(item.run.id))
    .map(({ run, result }) => ({
      id: run.id,
      name: run.name,
      meta: (
        <>
          {run.ms}ms
          <Badge variant={result.hit ? 'secondary' : 'destructive'}>{result.category || '没给类别'}</Badge>
        </>
      ),
      text: result.desc,
    }))

  return (
    <>
      <CompareStage
        panes={[
          { id: 'input', label: '输入', image: visionShot(curr) },
          { id: 'output', label: note ?? '各模型怎么写', content: <ResultList items={results} /> },
        ]}
      />
      <LabPanel>
        <LabField label='用哪个'>{picks.caption}</LabField>
        <LabChoice
          label='对比'
          multiple
          value={ids}
          options={captionRuns.map(run => ({ id: run.id, label: run.name, icon: <KindMarks compact name={run.name} /> }))}
          change={next => setShow(next.length === captionRuns.length ? '' : next.join(','))}
          action={
            <Button size='xs' variant='ghost' onClick={() => setShow(all ? candidates : '')}>
              {all ? '只看候选' : '全部'}
            </Button>
          }
        />
        <RateField topic='caption' id={curr.file} methods={captionRuns.filter(run => ids.includes(run.id)).map(run => ({ id: run.id, label: run.name }))} />
        {/* 能看出差别的几张排在最前 */}
        <ThumbGrid value={curr.file} change={setFile} items={thumbs} />
      </LabPanel>
    </>
  )
}

const exampleFiles = captionExamples.map(example => example.file)
const thumbs = [...exampleFiles.map(file => captionSamples.find(sample => sample.file === file)), ...captionSamples.filter(sample => !exampleFiles.includes(sample.file))].map(sample => ({
  id: sample.file,
  label: sample.truth[0],
  image: visionShot(sample),
}))
