import { KindMarks } from '@/components/model-kind'
import { LabField } from '@/components/lab-field'
import { LabPanel } from '@/components/lab-panel'
import { LabSelect } from '@/components/lab-select'
import { Progress, ProgressLabel } from '@/components/ui/progress'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { VerdictIcon, VerdictMark } from '@/components/verdict-icon'
import { reportGroups, type Report, type ReportItem } from '@/data/reports'
import { fileUrl } from '@/lib/file'
import { averageOf, useRatings } from '@/lib/ratings'
import { useQuery, useTab } from '@/lib/route'
import { useSettled } from '@/lib/settled'

const reports = reportGroups.flatMap(group => group.options)

// 报告：一次一份调研，中间比长短，右栏看选中那个的说明
export function ReportPage() {
  const [tab, setTab] = useTab(reports[0].id)
  const [itemId, setItem] = useQuery('item', '')
  const wanted = reports.find(item => item.id === tab) ?? reports[0]
  // 图墙的图下好再换
  const report = useSettled(
    wanted,
    wanted.items.flatMap(item => item.image?.src ?? [])
  )
  const curr = report.items.find(item => item.id === itemId) ?? report.items.find(item => item.verdict === 'best') ?? report.items[0]
  const View = report.items[0].image ? ImageWall : BarTable

  return (
    <>
      <div key={report.id} className='min-h-0 min-w-0 flex-1 overflow-y-auto p-4'>
        <View report={report} value={curr.id} change={setItem} />
      </div>
      <LabPanel>
        <LabSelect label='看哪份' value={wanted.id} groups={reportGroups} change={setTab} />
        {report.pick ? <LabField label='用哪个'>{report.pick}</LabField> : null}
        <div className='grid gap-3 border-t pt-4'>
          <div className='flex flex-wrap items-center gap-2 font-medium'>
            {curr.name}
            <KindMarks name={curr.kind ?? curr.name} />
            {curr.verdict ? <VerdictMark verdict={curr.verdict} /> : null}
          </div>
          {curr.facts.map(fact => (
            <div key={fact.label} className='grid grid-cols-[4.5rem_1fr] gap-2 text-xs leading-5'>
              <span className='text-muted-foreground'>{fact.label}</span>
              {fact.text}
            </div>
          ))}
        </div>
        {report.how ? <LabField label='怎么测的'>{report.how}</LabField> : null}
      </LabPanel>
    </>
  )
}

type ViewProps = { report: Report; value: string; change: (id: string) => void }

// 条形对比：一行一个方法，条长按这一列最大值
function BarTable(props: ViewProps) {
  const { columns, items } = props.report
  const max = columns.map((_, i) => Math.max(...items.map(item => item.bars[i]?.value ?? 0)))
  const judged = items.some(item => item.verdict)
  const rated = items.some(item => item.rating)

  return (
    <Table className='min-w-2xl table-fixed'>
      <TableHeader>
        <TableRow>
          <TableHead className='w-[30%]'>名字</TableHead>
          {judged ? <TableHead className='w-24'>评价</TableHead> : null}
          {rated ? <TableHead className='w-28'>我的打分</TableHead> : null}
          {columns.map(label => (
            <TableHead key={label}>{label}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map(item => (
          <TableRow key={item.id} data-state={item.id === props.value ? 'selected' : undefined} className='h-14 cursor-pointer' onClick={() => props.change(item.id)}>
            <TableCell>
              <button type='button' aria-pressed={item.id === props.value} className='flex cursor-pointer items-center gap-2 font-medium'>
                {item.name}
                <KindMarks name={item.kind ?? item.name} />
              </button>
            </TableCell>
            {judged ? <TableCell>{item.verdict ? <VerdictIcon verdict={item.verdict} /> : null}</TableCell> : null}
            {rated ? (
              <TableCell>
                <MyScore item={item} />
              </TableCell>
            ) : null}
            {columns.map((label, i) => (
              <TableCell key={label} className='pr-6'>
                {item.bars[i] ? (
                  <Progress value={Math.max((item.bars[i].value / max[i]) * 100, 1)}>
                    <ProgressLabel>{item.bars[i].text}</ProgressLabel>
                  </Progress>
                ) : (
                  '—'
                )}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

// 图墙：没有分数的调研直接看成图
function ImageWall(props: ViewProps) {
  return (
    <div className='grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-3'>
      {props.report.items.map(item => (
        <button
          key={item.id}
          type='button'
          aria-pressed={item.id === props.value}
          onClick={() => props.change(item.id)}
          className='cursor-pointer overflow-hidden rounded-md border bg-card text-left text-sm aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary'
        >
          <img src={fileUrl(item.image.src)} alt={item.name} decoding='sync' className='aspect-[4/3] w-full bg-muted object-contain' />
          <span className='flex items-center justify-between gap-2 px-2 py-1.5'>
            <span className='truncate'>{item.name}</span>
            <span className='flex shrink-0 items-center gap-2 text-xs'>
              <MyScore item={item} />
              <VerdictMark verdict={item.verdict} />
            </span>
          </span>
        </button>
      ))}
    </div>
  )
}

// 我打的平均分；没打过，表格里画横线，图墙里不显示
function MyScore(props: { item: ReportItem }) {
  const ratings = useRatings()
  const { rating, image } = props.item
  if (!rating) return null
  const single = rating.id ? ratings[rating.topic]?.[rating.method]?.[rating.id] : undefined
  const average = rating.id ? single && { score: single, count: 1 } : averageOf(ratings, rating.topic, rating.method)
  if (!average) return image ? null : '—'
  return (
    <span className='tabular-nums'>
      {average.count > 1 ? average.score.toFixed(1) : average.score} 分{image ? null : <span className='text-xs text-muted-foreground'> · {average.count} 张</span>}
    </span>
  )
}
