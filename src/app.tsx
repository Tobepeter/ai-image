import { useEffect, type ComponentType } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router'
import { Aperture, Boxes, Brush, ChartColumn, Clapperboard, MessageSquareText, Tags, Gamepad2, Image, LayoutGrid, Palette, ScanEye, Scissors, type LucideIcon } from 'lucide-react'
import { ThemeToggle } from '@/components/theme-toggle'
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import { visionSamples, visionShot } from '@/data/apple-vision'
import { abilities } from '@/data/editing-abilities'
import { pixelSuites } from '@/data/pixel'
import { themeSuites } from '@/data/themes'
import { loadRatings } from '@/lib/ratings'
import { preload } from '@/lib/settled'
import { AppleVisionPage } from '@/pages/apple-vision'
import { CaptionPage } from '@/pages/caption'
import { EditingPage } from '@/pages/editing'
import { ClassifyPage } from '@/pages/classify'
import { CutoutPage } from '@/pages/cutout'
import { ModelsPage } from '@/pages/models'
import { PixelPage } from '@/pages/pixel'
import { ReportPage } from '@/pages/report'
import { SlicingPage } from '@/pages/slicing'
import { ThemesPage } from '@/pages/themes'
import { VideoPage } from '@/pages/video'
import { VisionPage } from '@/pages/vision'

// 每页占满窗口：中间画面 + 右栏，由页面自己排
const pages: { id: string; label: string; icon: LucideIcon; page: ComponentType }[] = [
  { id: 'models', label: '模型', icon: Boxes, page: ModelsPage },
  { id: 'report', label: '报告', icon: ChartColumn, page: ReportPage },
  { id: 'themes', label: '题材', icon: Palette, page: ThemesPage },
  { id: 'pixel', label: '像素素材', icon: Gamepad2, page: PixelPage },
  { id: 'vision', label: '识别', icon: ScanEye, page: VisionPage },
  { id: 'apple-vision', label: 'Apple Vision', icon: Aperture, page: AppleVisionPage },
  { id: 'classify', label: '分类', icon: Tags, page: ClassifyPage },
  { id: 'caption', label: '一句话描述', icon: MessageSquareText, page: CaptionPage },
  { id: 'video', label: '视频理解', icon: Clapperboard, page: VideoPage },
  { id: 'editing', label: '图片编辑', icon: Brush, page: EditingPage },
  { id: 'cutout', label: '去背景', icon: Scissors, page: CutoutPage },
  { id: 'slicing', label: '拆图集', icon: LayoutGrid, page: SlicingPage },
]

const firstImages = [
  ...themeSuites[0].items,
  ...themeSuites.map(suite => suite.items[0]),
  ...pixelSuites.map(suite => suite.items[0]),
  ...visionSamples.map(visionShot),
  ...abilities[0].cases.map(item => item.input),
  abilities[0].cases[0].outputs.find(item => item.id === abilities[0].cases[0].pick).image,
]

// 视觉看板：shadcn 默认 Sidebar，右侧一页一个专题
export function App() {
  const location = useLocation()
  useEffect(() => {
    loadRatings().catch(() => {})
  }, [])
  // 打开看板后先把各页一进去就要的图下好，切页时不会晚一步冒出来
  useEffect(() => {
    const timer = setTimeout(() => preload(firstImages.map(image => image.src)), 500)
    return () => clearTimeout(timer)
  }, [])
  // 兼容旧的 #editing 链接
  if (location.hash.length > 1) return <Navigate to={`/${location.hash.slice(1)}`} replace />
  return (
    <Routes>
      <Route path='/:page/:tab?' element={<Layout />} />
      <Route path='*' element={<Navigate to={`/${pages[0].id}`} replace />} />
    </Routes>
  )
}

function Layout() {
  const params = useParams()
  const navigate = useNavigate()
  const curr = pages.find(page => page.id === params.page)
  if (!curr) return <Navigate to={`/${pages[0].id}`} replace />
  const Page = curr.page

  return (
    <SidebarProvider>
      <Sidebar collapsible='icon'>
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              {/* 照官方 sidebar-07 的头部：方块图标 + 两行文字 */}
              <SidebarMenuButton size='lg'>
                <div className='flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
                  <Image className='size-4' />
                </div>
                <div className='grid flex-1 text-left text-sm leading-tight'>
                  <span className='truncate font-medium'>AI 图像</span>
                  <span className='truncate text-xs'>实验看板</span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {pages.map(page => (
                  <SidebarMenuItem key={page.id}>
                    <SidebarMenuButton isActive={page.id === curr.id} tooltip={page.label} onClick={() => navigate(`/${page.id}`)}>
                      <page.icon />
                      <span>{page.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarRail />
      </Sidebar>

      {/* 撑满窗口高度，内容区自己滚动；看图的页可以按剩余高度排图 */}
      <SidebarInset className='h-svh'>
        {/* 顶栏：照官方 sidebar-07，折叠按钮 + 短分隔线 + 面包屑 */}
        <header className='flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12'>
          <div className='flex items-center gap-2 px-4'>
            <SidebarTrigger className='-ml-1' />
            <Separator orientation='vertical' className='mr-2 data-[orientation=vertical]:h-4' />
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem className='hidden md:block'>AI 图像</BreadcrumbItem>
                <BreadcrumbSeparator className='hidden md:block' />
                <BreadcrumbItem>
                  <BreadcrumbPage>{curr.label}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          <div className='ml-auto px-4'>
            <ThemeToggle />
          </div>
        </header>
        <div className='flex min-h-0 flex-1 flex-col border-t md:flex-row'>
          <Page key={curr.id} />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
