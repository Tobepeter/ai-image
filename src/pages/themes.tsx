import { SuiteView } from '@/components/suite-view'
import { themeSuites } from '@/data/themes'

// SDXL base 各题材效果
export function ThemesPage() {
  return <SuiteView pick='SDXL base 风景最稳，像素和文字是短板' suites={themeSuites} />
}
