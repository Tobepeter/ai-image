import { CompareStage } from '@/components/compare-stage'
import { DataSheet } from '@/components/data-sheet'
import { LabField } from '@/components/lab-field'
import { LabPanel } from '@/components/lab-panel'
import { ResultList } from '@/components/result-list'
import { ThumbGrid } from '@/components/thumb-grid'
import { Badge } from '@/components/ui/badge'
import { Progress, ProgressLabel } from '@/components/ui/progress'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { VerdictIcon } from '@/components/verdict-icon'
import { visionShot } from '@/data/apple-vision'
import { batchTime, classifyRuns, classifySamples } from '@/data/classify'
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
      <LabPanel footer={<ClassifyScores />}>
        <LabField label='用哪个'>SigLIP 2 + 英文提示：30 张对 29 张，每张 13ms</LabField>
        <ThumbGrid value={curr.file} change={setFile} items={classifySamples.map(sample => ({ id: sample.file, label: sample.truth[0], image: visionShot(sample) }))} />
      </LabPanel>
    </>
  )
}

function ClassifyScores() {
  return (
    <DataSheet title='分类 · 分数' description='同 30 张旅游图、10 个中文类别；估 200 张 = 冷启动一次 + 200 × 每张'>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>模型</TableHead>
            <TableHead>方式</TableHead>
            <TableHead>优点</TableHead>
            <TableHead>问题</TableHead>
            <TableHead>分对</TableHead>
            <TableHead>冷启动</TableHead>
            <TableHead>每张耗时</TableHead>
            <TableHead>估 200 张</TableHead>
            <TableHead>评价</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {classifyRuns.map(run => (
            <TableRow key={run.name}>
              <TableCell className='font-medium'>{run.name}</TableCell>
              <TableCell>
                <Badge variant='outline'>{run.way}</Badge>
              </TableCell>
              <TableCell className='whitespace-normal'>{run.pros}</TableCell>
              <TableCell className='whitespace-normal'>{run.cons}</TableCell>
              <TableCell>
                <Progress value={(run.hits / run.total) * 100}>
                  <ProgressLabel>
                    {run.hits}/{run.total}
                  </ProgressLabel>
                </Progress>
              </TableCell>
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
