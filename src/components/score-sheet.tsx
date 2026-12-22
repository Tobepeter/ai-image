import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { VerdictIcon } from '@/components/verdict-icon'
import type { EditCategory, EditMethod } from '@/data/editing'

// 分数抽屉：各方法的分数和人眼判断，平时收着
export function ScoreSheet(props: { category: EditCategory }) {
  const { category } = props
  return (
    <Sheet>
      <SheetTrigger render={<Button size='sm' variant='outline' />}>看分数</SheetTrigger>
      <SheetContent side='bottom' className='max-h-[80svh] overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>{category.label} · 分数</SheetTitle>
          <SheetDescription>{category.scoring}</SheetDescription>
        </SheetHeader>
        <div className='px-4 pb-4'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>方法</TableHead>
                {category.metrics.map(metric => (
                  <TableHead key={metric.key}>{metric.label}</TableHead>
                ))}
                <TableHead>人眼看</TableHead>
                <TableHead>评价</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {category.methods.map(method => (
                <TableRow key={method.id}>
                  <TableCell className='font-medium'>
                    <div className='flex items-center gap-2'>
                      {method.name}
                      {method.base ? <Badge variant='outline'>基线</Badge> : null}
                    </div>
                  </TableCell>
                  {category.metrics.map(metric => (
                    <TableCell key={metric.key}>{score(category, method, metric.key)?.toFixed(metric.digits ?? 2) ?? '—'}</TableCell>
                  ))}
                  <TableCell className='whitespace-normal'>{method.note}</TableCell>
                  <TableCell>
                    <VerdictIcon verdict={method.verdict} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SheetContent>
    </Sheet>
  )
}

// 某方法的一项分数：subset 时按看图这几张的逐张分数现算平均，否则用报告里的全量平均
function score(category: EditCategory, method: EditMethod, key: string) {
  if (!category.subset) return method.scores?.[key]
  const values = category.rows.map(row => row.outputs[method.id]?.scores?.[key]).filter(value => typeof value === 'number')
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : undefined
}
