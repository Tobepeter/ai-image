import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'

// 底部抽屉：表格、长文字平时收着，按钮放右栏底部
export function DataSheet(props: { button?: string; title: string; description?: string; children: ReactNode }) {
  return (
    <Sheet>
      <SheetTrigger render={<Button size='sm' variant='outline' />}>{props.button ?? '看分数'}</SheetTrigger>
      <SheetContent side='bottom' className='max-h-[80svh] overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>{props.title}</SheetTitle>
          {props.description ? <SheetDescription>{props.description}</SheetDescription> : null}
        </SheetHeader>
        <div className='grid gap-6 px-4 pb-4'>{props.children}</div>
      </SheetContent>
    </Sheet>
  )
}
