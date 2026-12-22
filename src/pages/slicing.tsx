import { CompareStage } from '@/components/compare-stage'
import { LabField } from '@/components/lab-field'
import { LabPanel } from '@/components/lab-panel'
import { ThumbGrid } from '@/components/thumb-grid'
import { slicedSheets } from '@/data/postprocess'
import { useQuery } from '@/lib/route'

// 拆图集：红框是自动找到的每个素材
export function SlicingPage() {
  const [id, setId] = useQuery('case', slicedSheets[0].id)
  const curr = slicedSheets.find(sheet => sheet.id === id) ?? slicedSheets[0]

  return (
    <>
      <CompareStage
        panes={[
          { id: 'input', label: '输入', image: curr.input },
          { id: 'output', label: <span className='text-foreground'>自动拆开</span>, image: curr.output },
        ]}
      />
      <LabPanel>
        <LabField label='用哪个'>抠掉背景再按连通域拆，假透明的图集也能拆</LabField>
        <ThumbGrid value={curr.id} change={setId} items={slicedSheets.map(sheet => ({ id: sheet.id, label: sheet.label, image: sheet.input }))} />
      </LabPanel>
    </>
  )
}
