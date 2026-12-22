import { KindMarks } from '@/components/model-kind'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { rate, useRatings } from '@/lib/ratings'

// 我的打分：一行一个输出，点 1–5，再点一次撤销
export function RateField(props: { topic: string; id: string; methods: { id: string; label: string }[] }) {
  const ratings = useRatings()
  if (!props.methods.length) return null
  return (
    <div className='grid grid-cols-[minmax(0,1fr)] gap-2'>
      <div className='flex items-center justify-between'>
        我的打分<span className='text-xs text-muted-foreground'>5 分最好</span>
      </div>
      {props.methods.map(method => {
        const score = ratings[props.topic]?.[method.id]?.[props.id]
        return (
          <div key={method.id} className='flex items-center justify-between gap-2'>
            <span className='flex min-w-0 items-center gap-1 text-xs' title={method.label}>
              <KindMarks compact name={method.label} />
              <span className='truncate'>{method.label}</span>
            </span>
            <ToggleGroup
              variant='outline'
              className='shrink-0'
              size='sm'
              aria-label={`给 ${method.label} 打分`}
              value={score ? [String(score)] : []}
              onValueChange={([next]) => rate(props.topic, method.id, props.id, next ? Number(next) : undefined)}
            >
              {['1', '2', '3', '4', '5'].map(value => (
                <ToggleGroupItem key={value} value={value} aria-label={`${value} 分`} className='w-6 min-w-6 px-0 text-xs aria-pressed:bg-primary aria-pressed:text-primary-foreground'>
                  {value}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        )
      })}
    </div>
  )
}
