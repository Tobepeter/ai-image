import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select'

export type LabSelectProps = {
  label: string
  value: string
  groups: { label: string; options: { id: string; label: string }[] }[]
  change: (value: string) => void
}

// 右栏下拉：选项多、要分组时用
export function LabSelect(props: LabSelectProps) {
  const items = props.groups.flatMap(group => group.options.map(option => ({ value: option.id, label: option.label })))
  return (
    <div className='grid gap-2'>
      {props.label}
      <Select items={items} value={props.value} onValueChange={value => props.change(value)}>
        <SelectTrigger className='w-full' aria-label={props.label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {props.groups.map(group => (
            <SelectGroup key={group.label}>
              <SelectLabel>{group.label}</SelectLabel>
              {group.options.map(option => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
