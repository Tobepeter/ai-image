import type { ComponentProps, ReactNode } from 'react'
import { ImageFrame } from '@/components/common/image-frame/image-frame'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { VerdictIcon } from '@/components/verdict-icon'
import type { EditCategory, EditMethod } from '@/data/editing'
import type { Img } from '@/data/editing-image'
import { fileUrl } from '@/lib/file'
import { useQuery } from '@/lib/route'
import { cn } from '@/lib/utils'

// 一类编辑：先看图（选一个用例，各方法大图并排），数据放第二个标签
export function EditCompare(props: { category: EditCategory }) {
  const { category } = props
  const [view, setView] = useQuery('view', 'images')
  return (
    <Tabs value={view} onValueChange={setView} className='min-h-0 flex-1'>
      <TabsList variant='line'>
        <TabsTrigger value='images'>对比</TabsTrigger>
        <TabsTrigger value='data'>数据</TabsTrigger>
      </TabsList>
      <TabsContent value='images' className='flex min-h-0 flex-col'>
        <CaseGallery category={category} />
      </TabsContent>
      <TabsContent value='data'>
        <MethodTable category={category} />
      </TabsContent>
    </Tabs>
  )
}

// 选用例 + 大图并排；点图预览时可在这一组里左右切换
function CaseGallery(props: { category: EditCategory }) {
  const { category } = props
  const [order, setOrder] = useQuery('case', '1')
  const index = Number(order) - 1
  const row = category.rows[index] ?? category.rows[0]
  const metric = category.metrics[0]
  const tiles = [
    { label: '输入', image: row.input },
    ...category.methods.filter(method => !method.sameAsInput).map(method => ({ label: method.name, image: row.outputs[method.id], method })),
    ...(row.truth ? [{ label: '答案', image: row.truth }] : []),
  ].filter(tile => tile.image)
  const items = tiles.map(tile => ({ src: fileUrl(tile.image.src), width: tile.image.width, height: tile.image.height }))

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-4'>
      {/* 用例选择 */}
      <div className='flex flex-wrap gap-2'>
        {category.rows.map((item, i) => (
          <Button key={item.name + i} size='sm' variant={i === index ? 'secondary' : 'ghost'} onClick={() => setOrder(String(i + 1))}>
            {item.name}
          </Button>
        ))}
      </div>

      {/* 大图并排 */}
      <div className={cn(fitGrid, 'md:grid-cols-2', tiles.length > 6 ? 'xl:grid-cols-4' : 'xl:grid-cols-3')}>
        {tiles.map((tile, i) => {
          const value = tile.image.scores?.[metric.key]
          return (
            <ImageCard
              key={tile.label}
              label={
                <>
                  {tile.label}
                  {'method' in tile && tile.method ? <VerdictIcon verdict={tile.method.verdict} /> : null}
                </>
              }
              description={typeof value === 'number' ? `${metric.label} ${value.toFixed(metric.digits ?? 2)}` : null}
              image={tile.image}
              index={i}
              items={items}
            />
          )
        })}
      </div>
    </div>
  )
}

// 方法对比表：分数 + 人眼判断
function MethodTable(props: { category: EditCategory }) {
  const { category } = props
  return (
    <Card>
      <CardHeader>
        <CardTitle>方法对比</CardTitle>
        <CardDescription>{category.scoring}</CardDescription>
      </CardHeader>
      <CardContent>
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
      </CardContent>
    </Card>
  )
}

// 某方法的一项分数：subset 时按看图这几张的逐张分数现算平均，否则用报告里的全量平均
function score(category: EditCategory, method: EditMethod, key: string) {
  if (!category.subset) return method.scores?.[key]
  const values = category.rows.map(row => row.outputs[method.id]?.scores?.[key]).filter(value => typeof value === 'number')
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : undefined
}

// 看图区的网格：撑满剩余高度，每行平分；太矮时保住最小高度，改成滚动
export const fitGrid = 'grid min-h-0 flex-1 auto-rows-[minmax(16rem,1fr)] gap-4'

// 图片卡：标题 + 一行数据 + 撑满剩余空间的大图
export function ImageCard(props: ComponentProps<typeof Card> & { label: ReactNode; description?: ReactNode; action?: ReactNode; image?: Img; index?: number; items?: PreviewItem[] }) {
  const { label, description, action, image, index, items, className, ...rest } = props
  return (
    <Card size='sm' className={cn('min-h-0', className)} {...rest}>
      <CardHeader>
        <CardTitle className='flex items-center justify-between gap-2'>{label}</CardTitle>
        {/* 没有数据也占一行，图片上沿对齐 */}
        <CardDescription>{description || '\u00a0'}</CardDescription>
        {action ? <CardAction>{action}</CardAction> : null}
      </CardHeader>
      <CardContent className='min-h-0 flex-1'>{image ? <BigImage image={image} index={index} items={items} /> : null}</CardContent>
    </Card>
  )
}

// 按原比例显示的大图，点开预览
function BigImage(props: { image: Img; index: number; items: PreviewItem[] }) {
  const { width, height } = props.image
  return (
    // CUSTOM: 外框按尺寸做容器查询，图取宽、高里更紧的一边，不裁不拉伸也不超出卡片
    <div className='flex size-full items-start justify-center' style={{ containerType: 'size' }}>
      <div style={{ aspectRatio: `${width} / ${height}`, width: `min(100cqw, 100cqh * ${width / height})` }}>
        <ImageFrame
          src={fileUrl(props.image.src)}
          alt=''
          width={width}
          height={height}
          fit='contain'
          loading='lazy'
          className='size-full rounded-md'
          previewGroup={{ index: props.index, items: props.items }}
        />
      </div>
    </div>
  )
}

type PreviewItem = { src: string; width: number; height: number }
