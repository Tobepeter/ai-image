import { SuiteView } from '@/components/suite-view'
import { pixelSuites } from '@/data/pixel'

// 像素游戏素材三套小样本
export function PixelPage() {
  return <SuiteView pick='道具图标能用，精灵图还不行' suites={pixelSuites} pixel />
}
