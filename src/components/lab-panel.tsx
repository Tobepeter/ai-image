import type { ReactNode } from 'react'
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from '@/components/ui/sidebar'

// 右参数栏：上面常驻的切换，中间选项，底部按钮；窄屏排到画面下面
export function LabPanel(props: { header?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  return (
    <Sidebar collapsible='none' className='h-auto w-full shrink-0 border-t text-sm max-md:max-h-1/2 md:h-full md:w-72 md:border-t-0 md:border-l'>
      {props.header ? <SidebarHeader className='p-3 pb-0'>{props.header}</SidebarHeader> : null}
      <SidebarContent className='gap-5 p-3'>{props.children}</SidebarContent>
      {props.footer ? <SidebarFooter className='flex-row border-t p-3 *:flex-1'>{props.footer}</SidebarFooter> : null}
    </Sidebar>
  )
}
