import report from '../../data/reports/editing/instruct.json'
import { img, type Img } from './editing-image'
import type { Verdict } from './verdict'

// 通用指令改图：一句话改图的大模型（FLUX 3 Klein、Qwen-Image-Edit），物料多来自公开评测集 GEdit-Bench；分数见 scripts/editing/score-instruct.py

export const instructModels: Record<string, string> = report.models

export type InstructCase = {
  id: string
  label: string
  prompt: string
  source?: string
  verdict?: Verdict
  note?: string // 人眼看的判断
  input: Img
  refs: Img[]
  outputs: Record<string, Img>
}

// 大模型独有的能力分组；删除里画了遮罩的并进“删除”标签和小模型比，没遮罩的在这里
export const instructGroups = [
  { id: 'object', label: '删物体' },
  { id: 'add', label: '加·换·挪' },
  { id: 'look', label: '改外观' },
  { id: 'text', label: '改字' },
  { id: 'global', label: '换背景·风格' },
  { id: 'expand', label: '扩图' },
  { id: 'reference', label: '多图参考' },
  { id: 'combo', label: '组合·开放' },
]

// 人眼看图：每条用例的短名和判断
const reviews: Record<string, { label: string; verdict?: Verdict; note?: string }> = {
  'gedit-subject-remove-ea887a20': { label: '去停车标志' },
  'gedit-subject-remove-87528670': { label: '去乐谱架' },
  'gedit-subject-add-cbb6a144': { label: '加桌子' },
  'gedit-subject-replace-a88fd018': { label: '公交换救护车' },
  'gedit2-size_adjustment_000015': { label: '佛像缩小' },
  'gedit2-relation_change_000018': { label: '椅子推进去' },
  'gedit-color_alter-f437c739': { label: '沙发改黄色' },
  'gedit-material_alter-46090cab': { label: '绵羊变玉质' },
  'gedit-ps_human-6ffe2a7e': { label: '卷发变直发' },
  'gedit-motion_change-06ec0c59': { label: '猫改睡觉' },
  'gedit-text_change-f4f263ee': { label: '中文改字' },
  'gedit-text_change-853bc02c': { label: '英文改字' },
  'gedit2-in_image_text_translation_000007': { label: '英译中' },
  'gedit2-chart_editing_000009': { label: '图表加趋势线' },
  'gedit-background_change-10082563': { label: '换背景' },
  'gedit-style_change-84111b91': { label: '水墨风格' },
  'gedit-tone_transfer-5c01bd87': { label: '调亮' },
  'gedit2-camera_motion_000004': { label: '镜头拉远' },
  'gedit2-line2image_000020': { label: '线稿上色' },
  'expand-lake-wide': { label: '横图扩成方图' },
  'expand-buddha-tall': { label: '竖图扩成横图' },
  'reference-cat-sofa': { label: '猫放沙发上' },
  'reference-logo-bus': { label: '标志印车身' },
  'gedit2-hybrid_000008': { label: '摘发带 + 换背景' },
  'gedit2-openset_000060': { label: '桥画成手绘图' },
  'gedit2-enhancement_000046': { label: '去雨' },
  'gedit2-enhancement_000044': { label: '去雪' },
}

type ReportCase = (typeof report.cases)[number] & { refs?: string[]; truth?: string; source?: string }
const cases = report.cases as ReportCase[]

function outputs(c: ReportCase) {
  return Object.fromEntries(Object.entries(c.outputs).map(([model, o]) => [model, img(o.image, o)]))
}

// 小模型对比页要的大模型输出：用例 id → 各模型输出
export function largeOutputs(id: string) {
  const c = cases.find(item => item.id === id)
  return c ? outputs(c) : {}
}

// 某组的用例；有输出的才展示
export function instructCases(group: string): InstructCase[] {
  return cases
    .filter(c => (c.group === 'remove' && !c.truth ? 'object' : c.group) === group && Object.keys(c.outputs).length)
    .map(c => ({
      id: c.id,
      prompt: c.prompt,
      source: c.source,
      label: c.id,
      ...reviews[c.id],
      input: img(c.image),
      refs: (c.refs ?? []).map(src => img(src)),
      outputs: outputs(c),
    }))
}

// 总览的能力清单：每种编辑小模型、大模型能不能做，选哪个；tab 是看图的标签
export const capabilities: { label: string; small: string; large: string; pick: string; tab: string; group?: string }[] = [
  { label: '删除（画了遮罩）', small: 'LaMa，1～2 秒', large: 'Klein 约 2 分钟', pick: '待定', tab: 'erase' },
  { label: '删除（说要删什么）', small: '做不了', large: 'Klein', pick: 'Klein', tab: 'instruct', group: 'object' },
  { label: '截图去字', small: 'Apple Vision 找字 + LaMa', large: '—', pick: '小模型', tab: 'detext' },
  { label: '抠图', small: 'BiRefNet', large: '不测', pick: '小模型', tab: 'cutout' },
  { label: '放大', small: 'SwinIR / Real-ESRGAN', large: '不测', pick: '小模型', tab: 'upscale' },
  { label: '修脸', small: 'CodeFormer', large: 'Klein', pick: '待定', tab: 'face' },
  { label: '上色', small: 'DDColor', large: 'Klein', pick: '待定', tab: 'colorize' },
  { label: '加、换、挪物体', small: '做不了', large: 'Klein', pick: 'Klein', tab: 'instruct', group: 'add' },
  { label: '改颜色、材质、发型、动作', small: '做不了', large: 'Klein', pick: 'Klein', tab: 'instruct', group: 'look' },
  { label: '改字、翻译、改图表', small: '做不了', large: 'Klein', pick: 'Klein', tab: 'instruct', group: 'text' },
  { label: '换背景、风格、调色、运镜', small: '做不了', large: 'Klein', pick: 'Klein', tab: 'instruct', group: 'global' },
  { label: '扩图', small: '做不了', large: 'Klein（+ 扩图 LoRA）', pick: '待定', tab: 'instruct', group: 'expand' },
  { label: '多图参考合成', small: '做不了', large: 'Klein，最多 10 张', pick: 'Klein', tab: 'instruct', group: 'reference' },
  { label: '组合指令、开放指令、去雨雪', small: '做不了', large: 'Klein', pick: 'Klein', tab: 'instruct', group: 'combo' },
]
