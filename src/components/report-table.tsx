import type { ReactNode } from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

export type ReportSection = {
  id: string
  title: string
  pick?: string // 用哪个
  note?: string // 分数怎么来的
  head: string[]
  rows: ReactNode[][] // 第一列是名字
}

// 报告里的一块：标题、结论、表格，测法放表格下面
export function ReportTable(props: { section: ReportSection }) {
  const { title, pick, note, head, rows } = props.section
  return (
    <section className='grid gap-2'>
      <div className='grid gap-1 px-2'>
        <h2 className='text-base font-medium'>{title}</h2>
        {pick ? <p className='text-sm'>用哪个：{pick}</p> : null}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            {head.map(label => (
              <TableHead key={label}>{label}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((cells, i) => (
            <TableRow key={i}>
              {cells.map((cell, j) => (
                // 长句才换行，名字和数字保持一行
                <TableCell key={head[j]} className={j === 0 ? 'font-medium' : typeof cell === 'string' && cell.length > 12 ? 'min-w-36 whitespace-normal' : undefined}>
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {note ? <p className='px-2 text-xs leading-5 text-muted-foreground'>怎么测的：{note}</p> : null}
    </section>
  )
}
