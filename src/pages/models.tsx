import { LabChoice } from '@/components/lab-choice'
import { LabField } from '@/components/lab-field'
import { LabPanel } from '@/components/lab-panel'
import { KindMark, KindMarks } from '@/components/model-kind'
import { Progress, ProgressLabel } from '@/components/ui/progress'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { VerdictIcon } from '@/components/verdict-icon'
import { kindLabel, kindsOf, type ModelKind } from '@/data/model-kind'
import { modelGroups } from '@/data/models'
import { useQuery } from '@/lib/route'

// 总览里没有纯算法
const kinds: ModelKind[] = ['special', 'general', 'system']

// 模型总览：每组内比体积和耗时，条长按组内最大值
export function ModelsPage() {
  const [group, setGroup] = useQuery('group', 'all')
  const [kind, setKind] = useQuery('kind', 'all')
  const shown = modelGroups
    .filter(item => group === 'all' || item.name === group)
    .map(item => ({ ...item, models: item.models.filter(model => kind === 'all' || kindsOf(model.name).includes(kind as ModelKind)) }))
    .filter(item => item.models.length)

  return (
    <>
      <section className='min-h-0 min-w-0 flex-1 overflow-y-auto px-4 pb-4'>
        {shown.map(item => {
          const maxMb = Math.max(...item.models.map(model => model.mb))
          const maxSec = Math.max(...item.models.map(model => model.sec))

          return (
            // 固定列宽，各组对齐，切换时不跳
            <Table key={item.name} className='mb-6 min-w-2xl table-fixed'>
              <TableHeader>
                <TableRow>
                  <TableHead className='w-[18%]'>{item.name}</TableHead>
                  <TableHead className='w-[10%]'>类型</TableHead>
                  <TableHead className='w-[17%]'>做了什么</TableHead>
                  <TableHead className='w-[15%]'>问题</TableHead>
                  <TableHead className='w-[15%]'>体积</TableHead>
                  <TableHead className='w-[15%]'>每张耗时</TableHead>
                  <TableHead className='w-[10%]'>评价</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {item.models.map(model => (
                  <TableRow key={model.name}>
                    <TableCell className='font-medium'>{model.name}</TableCell>
                    <TableCell>
                      <KindMarks name={model.name} />
                    </TableCell>
                    <TableCell className='whitespace-normal'>{model.task}</TableCell>
                    <TableCell className='whitespace-normal'>{model.issue ?? '—'}</TableCell>
                    <TableCell>
                      <Bar value={model.mb / maxMb} label={formatSize(model.mb)} />
                    </TableCell>
                    <TableCell>
                      <Bar value={model.sec / maxSec} label={`${model.sec} 秒`} />
                    </TableCell>
                    <TableCell>
                      <VerdictIcon verdict={model.verdict} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )
        })}
      </section>
      <LabPanel>
        <LabChoice label='用途' value={group} options={[{ id: 'all', label: '全部' }, ...modelGroups.map(item => ({ id: item.name, label: item.name }))]} change={setGroup} />
        <LabChoice label='类型' value={kind} options={[{ id: 'all', label: '全部' }, ...kinds.map(id => ({ id, label: kindLabel[id], icon: <KindMark compact kind={id} /> }))]} change={setKind} />
        <LabField label='用哪个'>出图用 Ming-Image，内存紧用 Z-Image-Turbo；分类用 SigLIP 2，一句话用 Qwen3.5-2B；改图先用专用的，说得清、圈不出来再用 FLUX 3 Klein</LabField>
      </LabPanel>
    </>
  )
}

// 对比条，数值放 Progress 自带的标签
function Bar(props: { value: number; label: string }) {
  return (
    <Progress value={Math.max(props.value * 100, 2)}>
      <ProgressLabel>{props.label}</ProgressLabel>
    </Progress>
  )
}

function formatSize(mb: number) {
  if (!mb) return '系统自带'
  return mb >= 1000 ? `${(mb / 1000).toFixed(1)}G` : `${mb}M`
}
