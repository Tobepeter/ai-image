import { ImageFrame } from '@/components/common/image-frame/image-frame'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { VerdictIcon } from '@/components/verdict-icon'
import { visionSampleRoot } from '@/data/apple-vision'
import { captionExamples, captionPicks, captionRuns, captionSamples } from '@/data/caption'
import { batchTime } from '@/data/classify'
import { fileUrl } from '@/lib/file'
import { useTab } from '@/lib/route'

// 一句话描述：结论（三个候选怎么选、要点、同图对比）和明细（全部模型的对比表、每张图结果）分开
export function CaptionPage() {
  const items = captionSamples.map(sample => ({ src: fileUrl(`${visionSampleRoot}/${sample.file}`), width: sample.width, height: sample.height }))
  const [tab, setTab] = useTab('summary')
  const picks = captionPicks.map(pick => ({ ...pick, run: captionRuns.find(run => run.id === pick.id) }))
  const pickIndex = picks.map(pick => captionRuns.findIndex(run => run.id === pick.id))
  const examples = captionExamples.map(example => ({ ...example, sample: captionSamples.find(sample => sample.file === example.file) }))
  const exampleItems = examples.map(example => items[captionSamples.indexOf(example.sample)])

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList>
        <TabsTrigger value='summary'>结论</TabsTrigger>
        <TabsTrigger value='detail'>明细</TabsTrigger>
      </TabsList>

      {/* 结论 */}
      <TabsContent value='summary' className='grid gap-4 xl:grid-cols-2'>
        <Card>
          <CardHeader>
            <CardTitle>三个候选怎么选</CardTitle>
            <CardDescription>都是本机小模型，同 30 张旅游图</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>什么时候用</TableHead>
                  <TableHead>模型</TableHead>
                  <TableHead>长处</TableHead>
                  <TableHead>短板</TableHead>
                  <TableHead>每张耗时</TableHead>
                  <TableHead>估 200 张</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {picks.map(pick => (
                  <TableRow key={pick.id}>
                    <TableCell>
                      <Badge variant={pick.role === '默认' ? 'default' : 'secondary'}>{pick.role}</Badge>
                    </TableCell>
                    <TableCell className='font-medium'>{pick.run.name}</TableCell>
                    <TableCell className='whitespace-normal'>{pick.good}</TableCell>
                    <TableCell className='whitespace-normal'>{pick.weak}</TableCell>
                    <TableCell>{pick.run.ms}ms</TableCell>
                    <TableCell>{batchTime(pick.run.coldS, pick.run.ms)}</TableCell>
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
                <strong>做攻略默认用 Qwen3.5-2B</strong>：站名、时间、价格、菜单这些字最有用，只有它会顺手读出来
              </li>
              <li>
                <strong>要画面描述准就换 4B</strong>：认东西最准，但字要另外交给 OCR，而且慢一倍
              </li>
              <li>
                <strong>只要个大概用 MiniCPM-V 1B</strong>：平均 10 个字，200 张比 2B 快半分钟
              </li>
              <li>
                <strong>不用再考虑的</strong>：Qwen3.5-0.8B（一半不给类别）、InternVL3.5 1B（比 2B 还慢）、2B 的 8bit（和 4bit 一样）
              </li>
              <li>
                <strong>描述好坏没有标准答案</strong>：唯一有分数的是类别分对，描述质量是人看 30 张的判断；在线大模型肯定更好，但那正是要省的成本
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card className='xl:col-span-2'>
          <CardHeader>
            <CardTitle>同一张图，三个候选怎么写</CardTitle>
            <CardDescription>挑了四张能看出差别的</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>图</TableHead>
                  <TableHead>差别</TableHead>
                  {picks.map(pick => (
                    <TableHead key={pick.id}>{pick.run.name}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {examples.map((example, index) => (
                  <TableRow key={example.file}>
                    <TableCell>
                      <ImageFrame
                        src={exampleItems[index].src}
                        alt=''
                        width={example.sample.width}
                        height={example.sample.height}
                        fit='cover'
                        loading='lazy'
                        className='aspect-square w-16 rounded-md'
                        previewGroup={{ index, items: exampleItems }}
                      />
                    </TableCell>
                    <TableCell className='font-medium whitespace-normal'>{example.note}</TableCell>
                    {pickIndex.map(runIndex => (
                      <TableCell key={runIndex} className='whitespace-normal'>
                        {example.sample.results[runIndex].desc}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </TabsContent>

      {/* 明细 */}
      <TabsContent value='detail' className='grid gap-4'>
        {/* 模型一览 */}
        <Card>
          <CardHeader>
            <CardTitle>模型对比</CardTitle>
            <CardDescription>同 30 张旅游图，要求一句中文描述 + 从 10 个类别里选一个</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>模型</TableHead>
                  <TableHead>优点</TableHead>
                  <TableHead>问题</TableHead>
                  <TableHead>类别分对</TableHead>
                  <TableHead>平均字数</TableHead>
                  <TableHead>体积</TableHead>
                  <TableHead>冷启动</TableHead>
                  <TableHead>每张耗时</TableHead>
                  <TableHead>估 200 张</TableHead>
                  <TableHead>评价</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {captionRuns.map(run => (
                  <TableRow key={run.name}>
                    <TableCell className='font-medium'>{run.name}</TableCell>
                    <TableCell className='whitespace-normal'>{run.pros}</TableCell>
                    <TableCell className='whitespace-normal'>{run.cons}</TableCell>
                    <TableCell>
                      <Badge variant={run.hits === run.total ? 'default' : 'secondary'}>
                        {run.hits}/{run.total}
                      </Badge>
                    </TableCell>
                    <TableCell>{run.chars} 字</TableCell>
                    <TableCell>{run.size}</TableCell>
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
          </CardContent>
        </Card>

        {/* 横向对比：每行一张图，每列一个模型的描述 */}
        <Card>
          <CardHeader>
            <CardTitle>每张图的结果</CardTitle>
            <CardDescription>红色是类别分错或没给</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>图</TableHead>
                  <TableHead>参考</TableHead>
                  {captionRuns.map(run => (
                    <TableHead key={run.name}>{run.name}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {captionSamples.map((sample, index) => (
                  <TableRow key={sample.file}>
                    <TableCell>
                      <ImageFrame
                        src={items[index].src}
                        alt=''
                        width={sample.width}
                        height={sample.height}
                        fit='cover'
                        loading='lazy'
                        className='aspect-square w-24 rounded-lg'
                        previewGroup={{ index, items }}
                      />
                    </TableCell>
                    <TableCell>
                      <div className='flex flex-col items-start gap-1'>
                        {sample.truth.map(item => (
                          <Badge key={item} variant='outline'>
                            {item}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    {sample.results.map((result, runIndex) => (
                      <TableCell key={captionRuns[runIndex].name} className='whitespace-normal'>
                        <div className='grid justify-items-start gap-1'>
                          <Badge variant={result.hit ? 'secondary' : 'destructive'}>{result.category || '没给类别'}</Badge>
                          {result.desc}
                        </div>
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  )
}
