import { useQuery, useTab } from '@/lib/route'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { BigImage, EditCompare } from '@/components/edit-compare'
import { EditPlayground } from '@/components/edit-playground'
import { Button } from '@/components/ui/button'
import { detext, editingCategories } from '@/data/editing'
import { fileUrl } from '@/lib/file'

// 图片编辑：总览 + 每类一个标签；目前只有专用小模型，以后再加通用指令改图
export function EditingPage() {
  const [tab, setTab] = useTab('summary')
  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList>
        <TabsTrigger value='summary'>总览</TabsTrigger>
        {editingCategories.map(category => (
          <TabsTrigger key={category.id} value={category.id}>
            {category.label}
          </TabsTrigger>
        ))}
        <TabsTrigger value='detext'>真实去字</TabsTrigger>
        <TabsTrigger value='playground'>试一试</TabsTrigger>
      </TabsList>

      {/* 总览 */}
      <TabsContent value='summary' className='grid gap-4 xl:grid-cols-2'>
        <Card>
          <CardHeader>
            <CardTitle>每类首选</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>类别</TableHead>
                  <TableHead>首选</TableHead>
                  <TableHead>每张</TableHead>
                  <TableHead>结论</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {editingCategories.map(category => {
                  // 取评价最高的一个
                  const best = ['best', 'good', 'ok'].map(v => category.methods.find(method => method.verdict === v)).find(Boolean)
                  return (
                    <TableRow key={category.id}>
                      <TableCell className='font-medium'>{category.label}</TableCell>
                      <TableCell>{best?.name ?? '—'}</TableCell>
                      <TableCell>{best ? `${Math.round(best.scores.ms)}ms` : '—'}</TableCell>
                      <TableCell className='whitespace-normal'>{category.claim}</TableCell>
                    </TableRow>
                  )
                })}
                <TableRow>
                  <TableCell className='font-medium'>真实去字</TableCell>
                  <TableCell>Apple Vision 找字 + LaMa</TableCell>
                  <TableCell>{detext.ms}ms</TableCell>
                  <TableCell className='whitespace-normal'>
                    能读出的字从 {detext.before} 个降到 {detext.after} 个
                  </TableCell>
                </TableRow>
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

      {/* 各类 */}
      {editingCategories.map(category => (
        <TabsContent key={category.id} value={category.id}>
          <EditCompare category={category} />
        </TabsContent>
      ))}

      {/* 真实去字 */}
      <TabsContent value='detext'>
        <DetextGallery />
      </TabsContent>

      {/* 调试入口 */}
      <TabsContent value='playground'>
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
    <div className='grid gap-4'>
      <div className='flex flex-wrap gap-2'>
        {detext.rows.map((item, i) => (
          <Button key={item.name} size='sm' variant={i === index ? 'secondary' : 'ghost'} onClick={() => setOrder(String(i + 1))}>
            {item.name}
          </Button>
        ))}
      </div>
      <div className='grid gap-4 lg:grid-cols-2'>
        {[
          { label: '原图', image: row.input, chars: row.before },
          { label: '去字后', image: row.output, chars: row.after },
        ].map((tile, i) => (
          <Card key={tile.label} size='sm'>
            <CardHeader>
              <CardTitle>{tile.label}</CardTitle>
              <CardDescription>{tile.chars} 个字</CardDescription>
            </CardHeader>
            <CardContent>
              <BigImage image={tile.image} index={i} items={items} />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
