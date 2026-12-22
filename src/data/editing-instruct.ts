import report from '../../data/reports/editing/instruct.json'
import { img, type Img } from './editing-image'
import type { Verdict } from './verdict'

// 通用指令改图：一句话改图的大模型（FLUX 3 Klein），物料多来自公开评测集 GEdit-Bench；分数见 scripts/editing/score-instruct.py

export const instructModels: Record<string, string> = report.models

export type InstructCase = {
  id: string
  label: string
  prompt: string
  verdict?: Verdict
  note?: string // 人眼看的判断
  plain?: Verdict // 不加 LoRA 的原版，和 verdict 不同时才写
  input: Img
  refs: Img[]
  outputs: Record<string, Img>
}

// 人眼看图：每条用例的短名和判断
const reviews: Record<string, { label: string; verdict?: Verdict; note?: string; plain?: Verdict }> = {
  'gedit-subject-remove-ea887a20': { label: '去停车标志', verdict: 'good', note: '标志去得干净，电线杆和房子接得上；上面的路牌也一起删了' },
  'gedit-subject-remove-87528670': { label: '去乐谱架', verdict: 'ok', note: '谱架没了，但吉他、话筒、墨镜、琴盒也被删掉' },
  'gedit-subject-add-cbb6a144': { label: '加桌子', verdict: 'weak', note: '没有桌子，盘子直接摆在地上，和乐高的比例、质感都不搭' },
  'gedit-subject-replace-a88fd018': { label: '公交换救护车', verdict: 'weak', note: '还是那辆公交，只是车身刷白一半，多了些乱码字' },
  'gedit2-size_adjustment_000015': { label: '佛像缩小', verdict: 'ok', note: '佛像缩小了，背后的山和树补得自然；要求缩一半，实际只缩了约三成' },
  'gedit2-relation_change_000018': { label: '椅子推进去', verdict: 'ok', note: '椅子往里挪了一点，没有推到桌下' },
  'gedit-color_alter-f437c739': { label: '沙发改黄色', verdict: 'good', note: '只改沙发，毯子、台灯都没动；一个靠垫跟着变黄' },
  'gedit-material_alter-46090cab': { label: '绵羊变玉质', verdict: 'weak', note: '羊毛只是变白、多了些碎斑，看不出玉' },
  'gedit-ps_human-6ffe2a7e': { label: '卷发变直发', verdict: 'good', note: '头发直了，脸和衣服没变；发色变浅' },
  'gedit-motion_change-06ec0c59': { label: '猫改睡觉', verdict: 'good', note: '闭眼趴下很自然，花纹还是同一只猫' },
  'gedit-text_change-f4f263ee': { label: '中文改字', verdict: 'good', note: '字写对了，字体和位置跟原来一致' },
  'gedit-text_change-853bc02c': { label: '英文改字', verdict: 'good', note: '字写对了，字体、粗细一致；白底略微发灰' },
  'gedit2-in_image_text_translation_000007': { label: '英译中', verdict: 'weak', note: '满屏假汉字，一个词都没翻对；画面本身没动' },
  'gedit2-chart_editing_000009': { label: '图表加趋势线', verdict: 'weak', note: '线画上了，但斜率明显不对，是随手画的，不是算出来的' },
  'gedit-background_change-10082563': { label: '换背景', verdict: 'ok', note: '球场逼真，动作和衣服保住；人被放大，墨镜和脸画坏，广告牌是乱码' },
  'gedit-style_change-84111b91': { label: '水墨风格', verdict: 'ok', note: '更像褪色旧画，没有水墨的笔触和留白，人还是彩色照片' },
  'gedit-tone_transfer-5c01bd87': { label: '调亮', verdict: 'ok', note: '只亮了一点，暗处发灰' },
  'gedit2-camera_motion_000004': { label: '镜头拉远', verdict: 'good', note: '补出全身和周围树林，脸、姿势、外套都对得上' },
  'gedit2-line2image_000020': { label: '线稿上色', verdict: 'good', note: '线条原样保留，发色按要求，夕阳光线统一' },
  'expand-lake-wide': { label: '横扩方', verdict: 'good', note: '两个都接得上，看不出接缝；天空颜色都略偏紫' },
  'expand-buddha-tall': { label: '竖扩横', verdict: 'good', plain: 'weak', note: '不加 LoRA 灰边原样没动；加了以后两侧山、屋檐、游客都补得自然' },
  'reference-cat-sofa': { label: '猫放沙发上', verdict: 'good', note: '猫的花纹、姿势都对，大小和光线合适，客厅没动' },
  'reference-logo-bus': { label: '标志印车身', verdict: 'ok', note: '标志贴上去了，角度大致对；下面的字糊成乱码，阴影也被一起印上' },
  'gedit2-hybrid_000008': { label: '摘发带 + 换背景', verdict: 'good', note: '两件事都做到，脸和姿势没变，光线跟着夕阳走' },
  'gedit2-openset_000060': { label: '桥画成手绘图', verdict: 'good', note: '真的换成俯视角度重画，桥、塔、屋顶都认得出' },
  'gedit2-enhancement_000046': { label: '去雨', verdict: 'good', note: '雨丝没了，路面仍是湿的，招牌没动' },
  'gedit2-enhancement_000044': { label: '去雪', verdict: 'good', note: '雪花全去掉，长椅上的积雪还在，人和街景没变' },
}

type ReportCase = (typeof report.cases)[number] & { refs?: string[]; truth?: string }
const cases = report.cases as ReportCase[]

function outputs(c: ReportCase) {
  return Object.fromEntries(Object.entries(c.outputs).map(([model, o]) => [model, img(o.image, o)]))
}

// 小模型对比页要的大模型输出：用例 id → 各模型输出
export function largeOutputs(id: string) {
  const c = cases.find(item => item.id === id)
  return c ? outputs(c) : {}
}

// 按 id 取一条用例，短名和判断在上面的 reviews
export function instructCase(id: string): InstructCase {
  const c = cases.find(item => item.id === id)
  return { id, prompt: c.prompt, ...reviews[id], input: img(c.image), refs: (c.refs ?? []).map(src => img(src)), outputs: outputs(c) }
}
