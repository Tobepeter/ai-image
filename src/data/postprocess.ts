import { square, type Shot } from './shot'
import type { Verdict } from './verdict'

// 五道具图集的去背景方法对比，结论取自 data/reports/sprite-item-sheet.md
const run = 'data/outputs/assets/sprite-postprocess/item-sheet/runs'

export const cutoutInput = square(`${run}/solid-bg/input/pixel-item-sprite-sheet.png`, 1254)

export const cutoutMethods: Method[] = [
  { id: 'solid', name: '纯色抠除', verdict: 'best', shot: { src: `${run}/solid-bg/previews/pixel-item-sprite-sheet.contact-sheet.png`, width: 900, height: 180 } },
  { id: 'opencv', name: 'OpenCV 连通域', verdict: 'good', shot: square(`${run}/opencv-components/bbox-overlay.png`, 1254) },
  { id: 'sam2', name: 'SAM2 框选', verdict: 'good', issue: '要先给框', shot: square(`${run}/sam2-box/chest.checker-preview.png`, 1254) },
  { id: 'rembg', name: 'rembg', verdict: 'weak', issue: '发灰发软', shot: square(`${run}/rembg/pixel-item-sprite-sheet.checker-preview.png`, 1254) },
]

// Dungeon 图集：棋盘格背景烘进了像素，去掉后按连通域拆开
const dungeon = 'data/outputs/assets/sprite-postprocess/dungeon-sheets/runs/checker-bg/debug'

const originals = 'data/input/assets/sprite-postprocess/dungeon-sheets/originals'

export const slicedSheets = [
  { id: 'dungeon01', label: '图集 1' },
  { id: 'dungeon02', label: '图集 2' },
].map(sheet => ({ ...sheet, input: square(`${originals}/${sheet.id}.png`, 1254), output: square(`${dungeon}/${sheet.id}.bbox-overlay.png`, 1254) }))

export type Method = {
  id: string
  name: string
  verdict: Verdict
  issue?: string
  shot: Shot
}
