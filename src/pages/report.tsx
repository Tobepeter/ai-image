import { LabChoice } from '@/components/lab-choice'
import { LabPanel } from '@/components/lab-panel'
import { ReportTable } from '@/components/report-table'
import { reports } from '@/components/reports'
import { useQuery, useTab } from '@/lib/route'

// 报告：各专题的分数和结论，右栏选看哪份、哪一块
export function ReportPage() {
  const [tab, setTab] = useTab(reports[0].id)
  const [part, setPart] = useQuery('part', 'all')
  const report = reports.find(item => item.id === tab) ?? reports[0]
  const wanted = report.sections.filter(section => section.id === part)
  const shown = wanted.length ? wanted : report.sections

  return (
    <>
      {/* 换一份就回到顶部 */}
      <div key={`${report.id}-${part}`} className='min-h-0 min-w-0 flex-1 overflow-y-auto p-4'>
        <div className='grid grid-cols-[minmax(0,1fr)] gap-10'>
          {shown.map(section => (
            <ReportTable key={section.id} section={section} />
          ))}
        </div>
      </div>
      <LabPanel>
        <LabChoice label='看哪份' value={report.id} options={reports} change={setTab} />
        {report.sections.length > 1 ? (
          <LabChoice
            label='看哪块'
            value={wanted.length ? part : 'all'}
            options={[{ id: 'all', label: '全部' }, ...report.sections.map(section => ({ id: section.id, label: section.title }))]}
            change={setPart}
          />
        ) : null}
      </LabPanel>
    </>
  )
}
