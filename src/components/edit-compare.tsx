import { ImageFrame } from '@/components/common/image-frame/image-frame'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { VerdictIcon } from '@/components/verdict-icon'
import type { EditCategory, Img } from '@/data/editing'
import { fileUrl } from '@/lib/file'
import { useQuery } from '@/lib/route'

// 一类编辑：先看图（选一个用例，各方法大图并排），数据放第二个标签
export function EditCompare(props: { category: EditCategory }) {
  const { category } = props
  const [view, setView] = useQuery('view', 'images')
  return (
    <Tabs value={view} onValueChange={setView}>
      <TabsList variant='line'>
        <TabsTrigger value='images'>对比</TabsTrigger>
        <TabsTrigger value='data'>数据</TabsTrigger>
      </TabsList>
      <TabsContent value='images'>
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
    <div className='grid gap-4'>
      {/* 用例选择 */}
      <div className='flex flex-wrap gap-2'>
        {category.rows.map((item, i) => (
          <Button key={item.name + i} size='sm' variant={i === index ? 'secondary' : 'ghost'} onClick={() => setOrder(String(i + 1))}>
            {item.name}
          </Button>
        ))}
      </div>

      {/* 大图并排 */}
      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'>
        {tiles.map((tile, i) => {
          const value = tile.image.scores?.[metric.key]
          return (
            <Card key={tile.label} size='sm'>
              <CardHeader>
                <CardTitle className='flex items-center justify-between gap-2'>
                  {tile.label}
                  {'method' in tile && tile.method ? <VerdictIcon verdict={tile.method.verdict} /> : null}
                </CardTitle>
                {/* 没有分数也占一行，图片上沿对齐 */}
                <CardDescription>{typeof value === 'number' ? `${metric.label} ${value.toFixed(metric.digits ?? 2)}` : '\u00a0'}</CardDescription>
              </CardHeader>
              <CardContent>
                <BigImage image={tile.image} index={i} items={items} />
              </CardContent>
            </Card>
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
                  <TableCell key={metric.key}>{method.scores[metric.key]?.toFixed(metric.digits ?? 2) ?? '—'}</TableCell>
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

// 按原比例显示的大图，点开预览
export function BigImage(props: { image: Img; index: number; items: { src: string; width: number; height: number }[] }) {
  return (
    // CUSTOM: 外层按真实宽高定比例，竖图横图都不裁不拉伸
    <div style={{ aspectRatio: `${props.image.width} / ${props.image.height}` }}>
      <ImageFrame
        src={fileUrl(props.image.src)}
        alt=''
        width={props.image.width}
        height={props.image.height}
        fit='contain'
        loading='lazy'
        className='size-full rounded-md'
        previewGroup={{ index: props.index, items: props.items }}
      />
    </div>
  )
}
