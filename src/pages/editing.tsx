import { useQuery, useTab } from '@/lib/route'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EditCompare, fitGrid, ImageCard } from '@/components/edit-compare'
import { EditPlayground } from '@/components/edit-playground'
import { Button } from '@/components/ui/button'
import { Link } from 'react-router'
import { detext, editingCategories } from '@/data/editing'
import { capabilities } from '@/data/editing-instruct'
import { InstructGallery } from '@/components/instruct-gallery'
import { fileUrl } from '@/lib/file'
import { cn } from '@/lib/utils'

// 图片编辑：按能力分标签；专用小模型和通用大模型能重叠的放一起比，只有大模型能做的单独一个标签
export function EditingPage() {
  const [tab, setTab] = useTab('summary')
  const [erase, ...rest] = editingCategories
  const tabs = [erase, { id: 'detext', label: '截图去字' }, ...rest, { id: 'instruct', label: '大模型独有' }]
  return (
    <Tabs value={tab} onValueChange={setTab} className='min-h-0 flex-1'>
      <TabsList>
        <TabsTrigger value='summary'>总览</TabsTrigger>
        {tabs.map(item => (
          <TabsTrigger key={item.id} value={item.id}>
            {item.label}
          </TabsTrigger>
        ))}
        <TabsTrigger value='playground'>试一试</TabsTrigger>
      </TabsList>

      {/* 总览 */}
      <TabsContent value='summary' className='grid gap-4 xl:grid-cols-[2fr_1fr]'>
        <Card>
          <CardHeader>
            <CardTitle>能力清单</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>能力</TableHead>
                  <TableHead>专用小模型</TableHead>
                  <TableHead>通用大模型</TableHead>
                  <TableHead>选哪个</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {capabilities.map(item => (
                  <TableRow key={item.label}>
                    <TableCell className='font-medium'>
                      <Link className='underline-offset-4 hover:underline' to={`/editing/${item.tab}${item.group ? `?group=${item.group}` : ''}`}>
                        {item.label}
                      </Link>
                    </TableCell>
                    <TableCell className={cn(item.small === '做不了' && 'text-muted-foreground')}>{item.small}</TableCell>
                    <TableCell>{item.large}</TableCell>
                    <TableCell>{item.pick}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>要点</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className='grid list-disc gap-2 pl-5'>
              <li>
                <strong>分数怎么来</strong>：能造出答案的就造——干净原图上加字、挖洞、缩小、转黑白，处理完和原图比；造不出的用 OCR 复查或无参考画质分，再加人眼看
              </li>
              <li>
                <strong>分数和人眼大多一致，但不全</strong>：上色轻量版分数略好，实际把肉配成绿色；修脸 GFPGAN 画质分最高，实际会把人修成另一个人
              </li>
              <li>
                <strong>大模型能做的多，但不是样样稳</strong>：27 条独有用例，15 条能直接用，7 条做到一半，5 条不行；强在扩图、去雨雪、改动作、改几个字，弱在加换物体、整图翻译、改图表
              </li>
              <li>
                <strong>大模型会顺手多改</strong>：让删谱架，把吉他和话筒也删了；整张还会重画一遍，颜色略偏
              </li>
              <li>
                <strong>两边都能做的先用小模型</strong>：快几十到几千倍；大模型留给小模型修不好的单张
              </li>
              <li>
                <strong>擦除用 LaMa 就够</strong>：OpenCV 传统修补留糊斑，MAT 只吃 512 尺寸留残影
              </li>
              <li>
                <strong>抠图新一代差距很大</strong>：5 月用的 u2net 重合度 0.35，BiRefNet 0.96；Apple Vision 免费最快，但只认显眼主体
              </li>
              <li>
                <strong>修脸要防“换人”</strong>：测试的低清脸降质很重，修出来都清楚，但大多认不出是本人，CodeFormer 相对最像
              </li>
            </ul>
          </CardContent>
        </Card>
      </TabsContent>

      {/* 各类：小模型和大模型能重叠的并排比 */}
      {editingCategories.map(category => (
        <TabsContent key={category.id} value={category.id} className='flex min-h-0 flex-col'>
          <EditCompare category={category} />
        </TabsContent>
      ))}

      {/* 截图去字 */}
      <TabsContent value='detext' className='flex min-h-0 flex-col'>
        <DetextGallery />
      </TabsContent>

      {/* 大模型独有 */}
      <TabsContent value='instruct' className='flex min-h-0 flex-col'>
        <InstructGallery />
      </TabsContent>

      {/* 调试入口 */}
      <TabsContent value='playground' className='flex min-h-0 flex-col'>
        <EditPlayground />
      </TabsContent>
    </Tabs>
  )
}

// 真实去字：选一张图，去字前后大图并排
function DetextGallery() {
  const [order, setOrder] = useQuery('case', '1')
  const index = Number(order) - 1
  const row = detext.rows[index] ?? detext.rows[0]
  const items = [row.input, row.output].map(image => ({ src: fileUrl(image.src), width: image.width, height: image.height }))

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-4'>
      <div className='flex flex-wrap gap-2'>
        {detext.rows.map((item, i) => (
          <Button key={item.name} size='sm' variant={i === index ? 'secondary' : 'ghost'} onClick={() => setOrder(String(i + 1))}>
            {item.name}
          </Button>
        ))}
      </div>
      <div className={cn(fitGrid, 'lg:grid-cols-2')}>
        {[
          { label: '原图', image: row.input, chars: row.before },
          { label: '去字后', image: row.output, chars: row.after },
        ].map((tile, i) => (
          <ImageCard key={tile.label} label={tile.label} description={`${tile.chars} 个字`} image={tile.image} index={i} items={items} />
        ))}
      </div>
    </div>
  )
}
