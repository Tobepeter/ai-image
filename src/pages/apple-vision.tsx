import { CompareStage } from '@/components/compare-stage'
import { DataSheet } from '@/components/data-sheet'
import { LabChoice } from '@/components/lab-choice'
import { LabField } from '@/components/lab-field'
import { LabPanel } from '@/components/lab-panel'
import { ResultList } from '@/components/result-list'
import { ThumbGrid } from '@/components/thumb-grid'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { VerdictIcon } from '@/components/verdict-icon'
import { appleVisionChecks, visionSamples, visionShot, type VisionSample } from '@/data/apple-vision'
import { specificLabels } from '@/data/vision-labels'
import { useQuery } from '@/lib/route'
import { useSettled } from '@/lib/settled'

// 按“文字图判断”分流，场景图按美学分从高到低
const groups = [
  { id: 'scene', label: '场景图', samples: visionSamples.filter(sample => !sample.aesthetics.utility).sort((a, b) => b.aesthetics.score - a.aesthetics.score) },
  { id: 'text', label: '文字图', samples: visionSamples.filter(sample => sample.aesthetics.utility) },
]

// Apple Vision：一张图，系统自带能力都认出了什么
export function AppleVisionPage() {
  const [file, setFile] = useQuery('case', groups[0].samples[0].file)
  const wanted = visionSamples.find(sample => sample.file === file) ?? groups[0].samples[0]
  const next = { curr: wanted, group: groups.find(item => item.samples.includes(wanted)) }
  // 换组时缩略图和大图一次换完
  const { curr, group } = useSettled(
    next,
    next.group.samples.map(sample => visionShot(sample).src)
  )

  return (
    <>
      <CompareStage
        panes={[
          { id: 'input', label: '输入', image: visionShot(curr) },
          { id: 'output', label: '认出了什么', content: <ResultList items={results(curr)} /> },
        ]}
      />
      <LabPanel
        footer={
          <DataSheet title='Apple Vision · 能力' description='30 张旅游图，耗时是单张平均'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>能力</TableHead>
                  <TableHead>效果</TableHead>
                  <TableHead>每张耗时</TableHead>
                  <TableHead>评价</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {appleVisionChecks.map(check => (
                  <TableRow key={check.name}>
                    <TableCell className='font-medium'>{check.name}</TableCell>
                    <TableCell className='whitespace-normal'>{check.note}</TableCell>
                    <TableCell>{check.ms}ms</TableCell>
                    <TableCell>
                      <VerdictIcon verdict={check.verdict} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataSheet>
        }
      >
        <LabField label='用来做什么'>分出文字图、读印刷字，每张 0.25 秒；场景只认大类</LabField>
        <LabChoice label='自动分成两类' value={next.group.id} options={groups} change={id => setFile(groups.find(item => item.id === id).samples[0].file)} />
        <ThumbGrid
          value={curr.file}
          change={setFile}
          items={group.samples.map(sample => ({
            id: sample.file,
            label: group.id === 'text' ? `${sample.text.chars} 字` : `美学 ${sample.aesthetics.score.toFixed(2)}`,
            image: visionShot(sample),
          }))}
        />
      </LabPanel>
    </>
  )
}

function results(sample: VisionSample) {
  return [
    { id: 'score', name: '美学分', meta: sample.aesthetics.score.toFixed(2) },
    { id: 'faces', name: '人脸', meta: `${sample.faces} 张` },
    { id: 'labels', name: '场景标签', meta: specificLabels(sample.labels, 3).map(label => <Badge key={label} variant='outline' children={label} />) },
    { id: 'text', name: '文字', meta: `${sample.text.chars} 字`, text: sample.text.lines.length ? <p className='whitespace-pre-line'>{sample.text.lines.join('\n')}</p> : null },
  ]
}
