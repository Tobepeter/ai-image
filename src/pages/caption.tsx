import { CompareStage } from '@/components/compare-stage'
import { DataSheet } from '@/components/data-sheet'
import { LabChoice } from '@/components/lab-choice'
import { LabField } from '@/components/lab-field'
import { LabPanel } from '@/components/lab-panel'
import { ResultList } from '@/components/result-list'
import { ThumbGrid } from '@/components/thumb-grid'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { VerdictIcon } from '@/components/verdict-icon'
import { visionShot } from '@/data/apple-vision'
import { captionExamples, captionPicks, captionRuns, captionSamples } from '@/data/caption'
import { batchTime } from '@/data/classify'
import { useQuery } from '@/lib/route'

// 一句话描述：一张图，各模型怎么写；默认看三个候选
export function CaptionPage() {
  const picks = captionPicks.map(pick => pick.id).join(',')
  const [file, setFile] = useQuery('case', captionExamples[0].file)
  const [show, setShow] = useQuery('show', picks)
  const curr = captionSamples.find(sample => sample.file === file) ?? captionSamples[0]
  const ids = show.split(',')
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
      <LabPanel footer={<CaptionScores />}>
        <LabField label='用哪个'>默认 Qwen3.5-2B，会读图里的字；要画面准换 4B，要快换 MiniCPM-V 1B</LabField>
        <LabChoice
          label='对比'
          multiple
          value={ids}
          options={captionRuns.map(run => ({ id: run.id, label: run.name }))}
          change={next => setShow(next.join(',') || picks)}
          action={
            <Button size='xs' variant='ghost' onClick={() => setShow(all ? picks : captionRuns.map(run => run.id).join(','))}>
              {all ? '只看候选' : '全部'}
            </Button>
          }
        />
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

function CaptionScores() {
  return (
    <DataSheet title='一句话描述 · 分数' description='同 30 张旅游图，要求一句中文描述 + 从 10 个类别里选一个；描述好坏是人看的，没有分数'>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>模型</TableHead>
            <TableHead>优点</TableHead>
            <TableHead>问题</TableHead>
            <TableHead>类别分对</TableHead>
            <TableHead>平均字数</TableHead>
            <TableHead>体积</TableHead>
            <TableHead>冷启动</TableHead>
            <TableHead>每张耗时</TableHead>
            <TableHead>估 200 张</TableHead>
            <TableHead>评价</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {captionRuns.map(run => (
            <TableRow key={run.id}>
              <TableCell className='font-medium'>{run.name}</TableCell>
              <TableCell className='whitespace-normal'>{run.pros}</TableCell>
              <TableCell className='whitespace-normal'>{run.cons}</TableCell>
              <TableCell>
                {run.hits}/{run.total}
              </TableCell>
              <TableCell>{run.chars} 字</TableCell>
              <TableCell>{run.size}</TableCell>
              <TableCell>{run.coldS === 'pending' ? <Badge variant='outline'>待重测</Badge> : run.coldS ? `${run.coldS}s` : '—'}</TableCell>
              <TableCell>{run.ms}ms</TableCell>
              <TableCell>{batchTime(run.coldS, run.ms)}</TableCell>
              <TableCell>
                <VerdictIcon verdict={run.verdict} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </DataSheet>
  )
}
