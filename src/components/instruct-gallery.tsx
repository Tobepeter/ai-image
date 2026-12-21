import { fitGrid, ImageCard } from '@/components/edit-compare'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { VerdictIcon } from '@/components/verdict-icon'
import { instructCases, instructGroups, instructModels } from '@/data/editing-instruct'
import type { Img } from '@/data/editing-image'
import { fileUrl } from '@/lib/file'
import { useQuery } from '@/lib/route'
import { cn } from '@/lib/utils'

// 只有大模型能做的编辑：按能力分组，每组选一条用例，输入和各模型输出大图并排
export function InstructGallery() {
  const groups = instructGroups.filter(group => instructCases(group.id).length)
  const [group, setGroup] = useQuery('group', groups[0]?.id ?? '')
  return (
    <Tabs value={group} onValueChange={setGroup} className='min-h-0 flex-1'>
      <TabsList variant='line'>
        {groups.map(item => (
          <TabsTrigger key={item.id} value={item.id}>
            {item.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {groups.map(item => (
        <TabsContent key={item.id} value={item.id} className='flex min-h-0 flex-col'>
          <GroupGallery group={item.id} />
        </TabsContent>
      ))}
    </Tabs>
  )
}

function GroupGallery(props: { group: string }) {
  const cases = instructCases(props.group)
  const [order, setOrder] = useQuery('case', '1')
  const index = Number(order) - 1
  const row = cases[index] ?? cases[0]
  const tiles: { label: string; image: Img; description?: string }[] = [
    { label: '输入', image: row.input },
    ...row.refs.map((image, i) => ({ label: `参考图 ${i + 2}`, image })),
    ...Object.entries(row.outputs).map(([model, image]) => ({ label: instructModels[model], image, description: describe(image) })),
  ]
  const items = tiles.map(tile => ({ src: fileUrl(tile.image.src), width: tile.image.width, height: tile.image.height }))

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-4'>
      {/* 用例选择 */}
      <div className='flex flex-wrap gap-2'>
        {cases.map((item, i) => (
          <Button key={item.id} size='sm' variant={i === index ? 'secondary' : 'ghost'} onClick={() => setOrder(String(i + 1))}>
            {item.label}
            {item.verdict ? <VerdictIcon verdict={item.verdict} /> : null}
          </Button>
        ))}
      </div>

      {/* 指令和判断 */}
      <div className='grid gap-1 text-sm'>
        <p>
          <span className='text-muted-foreground'>指令：</span>
          {row.prompt}
        </p>
        {row.note ? (
          <p>
            <span className='text-muted-foreground'>看图：</span>
            {row.note}
          </p>
        ) : null}
      </div>

      {/* 大图并排 */}
      <div className={cn(fitGrid, 'md:grid-cols-2', tiles.length > 2 && 'xl:grid-cols-3')}>
        {tiles.map((tile, i) => (
          <ImageCard key={tile.label} label={tile.label} description={tile.description} image={tile.image} index={i} items={items} />
        ))}
      </div>
    </div>
  )
}

// 输出卡的一行数据：改动面积（扩图看原图区域）+ 耗时
function describe(image: Img) {
  const { changed, outside, ms } = image.scores as { changed: number; outside?: number; ms: number }
  const area = outside === undefined ? `改动面积 ${Math.round(changed * 100)}%` : `原有区域改动 ${Math.round(outside * 100)}%`
  return `${area} · ${Math.round(ms / 1000)} 秒`
}
