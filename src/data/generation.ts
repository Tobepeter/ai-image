import cases from '../../data/input/prompts/generation/cases.json'
import timingReport from '../../data/reports/generation/timing.json'
import { square, type Shot } from './shot'
import type { Verdict } from './verdict'

// 生图：15 句中文提示词，同一个种子，1024×1024；评价是人看的
export const genPick = '画面和中文字用 Ming-Image，内存紧或做像素素材用 Z-Image-Turbo；FLUX 3 Klein 留着改图'

const models: { id: ModelId; name: string }[] = [
  { id: 'ming-image-0.2', name: 'Ming-Image 0.2' },
  { id: 'flux3-klein', name: 'FLUX 3 Klein' },
  { id: 'z-image-turbo', name: 'Z-Image-Turbo' },
]

// 题号 → 各模型的评价和一句说明
const reviews: Record<string, Partial<Record<ModelId, [Verdict, string]>>> = {
  'elder-fan': { 'ming-image-0.2': ['best', '扇子、草帽、衣着都对，构图最好'], 'flux3-klein': ['ok', '蒲扇画成了折扇样'], 'z-image-turbo': ['good', '该有的都有'] },
  'family-dog': { 'ming-image-0.2': ['good', '女子的衬衫成了 T 恤，其余都对'], 'flux3-klein': ['good', '女子的衬衫成了 T 恤，其余都对'], 'z-image-turbo': ['best', '衣服颜色和款式全对'] },
  'ink-nest': { 'ming-image-0.2': ['best', '鸟巢和山水都像，多了几行假题字'], 'flux3-klein': ['weak', '不像鸟巢，多了假题字'], 'z-image-turbo': ['good', '鸟巢像，山水简单些'] },
  'mirror-sunset': { 'ming-image-0.2': ['best', '后视镜、公路、晚霞都对，最有电影感'], 'flux3-klein': ['good', '都对，光线平一些'], 'z-image-turbo': ['good', '画的是车外后视镜，也说得通'] },
  salad: { 'ming-image-0.2': ['best', '没有餐具，最清爽'], 'flux3-klein': ['good', '没有餐具，水果认不太出'], 'z-image-turbo': ['weak', '说了不要，还是放了叉子'] },
  flamingo: { 'ming-image-0.2': ['ok', '火烈鸟比公交车矮一截'], 'flux3-klein': ['good', '够巨大，没画公交车'], 'z-image-turbo': ['ok', '只比小孩高一点'] },
  'odd-zoo': { 'ming-image-0.2': ['ok', '拆成六格；鹿角对了，象鼻还在'], 'flux3-klein': ['weak', '奶牛和大象混成一只'], 'z-image-turbo': ['weak', '没有奶牛，象鼻还在'] },
  'pine-crane': { 'ming-image-0.2': ['best', '字全对，双鹤起舞，留白够'], 'flux3-klein': ['weak', '“鹤”“延”写错，鹤不像鹤'], 'z-image-turbo': ['good', '字全对，鹤没有起舞'] },
  'reunion-card': { 'ming-image-0.2': ['best', '四个字全对'], 'flux3-klein': ['weak', '四个字都写错'], 'z-image-turbo': ['ok', '少了一个“圆”，卡片多一张'] },
  drone: { 'ming-image-0.2': ['ok', '蓝图最像；螺旋桨标成摄像头，小字是乱写的'], 'flux3-klein': ['weak', '标题和标注都写错'], 'z-image-turbo': ['ok', '“桨”写成“架”，不是蓝图，指线没指准'] },
  'stone-tools': { 'ming-image-0.2': ['best', '字全对，标注重复了一遍'], 'flux3-klein': ['ok', '“磨”少笔画'], 'z-image-turbo': ['ok', '写成“磨牙石器”'] },
  'security-app': { 'ming-image-0.2': ['ok', '“喊话”写成“喷喊”'], 'flux3-klein': ['ok', '布局对，“监”“语”笔画错'], 'z-image-turbo': ['best', '字和按钮都对'] },
  'potion-icon': { 'ming-image-0.2': ['good', '像素清楚，颜色略多'], 'flux3-klein': ['ok', '高光太细，不够像素'], 'z-image-turbo': ['best', '像素最干净，颜色少'] },
  'slime-sheet': { 'ming-image-0.2': ['weak', '四帧一样，没有弹跳'], 'flux3-klein': ['weak', '四帧几乎一样，还长了叶子'], 'z-image-turbo': ['weak', '画了六只，动作都一样'] },
  'iso-house': { 'ming-image-0.2': ['good', '都对，背景有很淡的网格'], 'flux3-klein': ['ok', '不是等距视角，多一只桶'], 'z-image-turbo': ['best', '等距、灯、两只桶都对'] },
}

const timing: Record<string, { ms: Record<string, number>; peak_gb: number }> = timingReport

// 5 题里要写的词共 10 个，放大逐字看，缺笔画也算错；自动认字会把错字判对，没用
const words: Record<ModelId, number> = { 'ming-image-0.2': 8, 'flux3-klein': 1, 'z-image-turbo': 7 }
export const wordTotal = 10

export const genCases: GenCase[] = cases.map(item => ({
  id: item.id,
  name: item.name,
  prompt: item.prompt,
  outputs: models.flatMap(model => {
    const ms = timing[model.id]?.ms[item.id]
    if (!ms) return []
    const [verdict, note] = reviews[item.id]?.[model.id] ?? []
    return { ...model, ms, verdict, note, image: square(`data/outputs/generation/${model.id}/${item.id}.png`, 1024) }
  }),
}))

const summary: Record<ModelId, { verdict: Verdict; pros: string; cons: string }> = {
  'ming-image-0.2': { verdict: 'best', pros: '构图和质感最好，中文字最准', cons: '占内存最多；纯色背景有很淡的网格；小字会乱写' },
  'flux3-klein': { verdict: 'ok', pros: '改图也能用，照片质感不差', cons: '中文字基本写错，中国题材不熟' },
  'z-image-turbo': { verdict: 'good', pros: '最快，内存不到一半，像素素材最干净', cons: '说了不要的东西还会画' },
}

// 每个模型的汇总
export const genModels = models.map(model => {
  const all = Object.values(timing[model.id].ms).sort((a, b) => a - b)
  const reviewed = genCases.flatMap(item => item.outputs.filter(output => output.id === model.id))
  return {
    ...model,
    ...summary[model.id],
    ms: all[Math.floor(all.length / 2)],
    peakGb: timing[model.id].peak_gb,
    words: words[model.id],
    best: reviewed.filter(output => output.verdict === 'best').length,
    weak: reviewed.filter(output => output.verdict === 'weak').length,
  }
})

export type ModelId = 'ming-image-0.2' | 'flux3-klein' | 'z-image-turbo'

export type GenCase = {
  id: string
  name: string
  prompt: string
  outputs: { id: ModelId; name: string; ms: number; verdict?: Verdict; note?: string; image: Shot }[]
}
