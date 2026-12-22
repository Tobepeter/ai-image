import eraseReport from '../../data/reports/editing/erase.json'
import detextReport from '../../data/reports/editing/detext.json'
import cutoutReport from '../../data/reports/editing/cutout.json'
import upscaleReport from '../../data/reports/editing/upscale.json'
import faceReport from '../../data/reports/editing/face.json'
import colorizeReport from '../../data/reports/editing/colorize.json'
import { img, type Img } from './editing-image'
import { largeOutputs } from './editing-instruct'
import type { Verdict } from './verdict'

// 图片编辑：每类专用小模型的分数、人眼判断、逐张对比，能重叠的并入通用大模型；输出图在任务目录 .temp/tasks/ai-image/files/editing/results/

export type EditMethod = {
  id: string
  name: string
  base?: boolean // 基线，不是模型
  sameAsInput?: boolean // 输出就是输入本身，看图时不重复显示
  verdict: Verdict
  note: string // 人眼看的判断
  scores: Record<string, number>
}

export type EditMetric = { key: string; label: string; digits?: number }

export type EditRow = {
  name: string
  input: Img
  truth?: Img // 标准答案，没有为空
  outputs: Record<string, Img>
}

export type EditCategory = {
  id: string
  label: string
  claim: string // 一句话结论
  scoring: string // 分数怎么来的
  subset?: boolean // 表里按看图这几张算平均（大模型只跑了这几张）
  metrics: EditMetric[]
  methods: EditMethod[]
  rows: EditRow[]
}

const kindName: Record<string, string> = { subtitle: '字幕', watermark: '水印 + 播放键', holes: '挖洞' }

function methods(table: Record<string, Record<string, number>>, meta: Record<string, Omit<EditMethod, 'id' | 'scores'>>) {
  return Object.entries(meta).map(([id, m]) => ({ id, ...m, scores: table[id] }))
}

// 擦除补全：每类挑两张不同场景，能看出差别的
const erasePicks: Record<string, string[]> = { subtitle: ['food-01', 'menu-02'], watermark: ['lake-02', 'tourists-01'], holes: ['night-02', 'sign-03'] }

const eraseRows: EditRow[] = Object.entries(erasePicks).flatMap(([kind, names]) =>
  names.map(name => {
    const c = eraseReport.cases.find(item => item.kind === kind && item.name === name)
    return {
      name: `${kindName[kind]} · ${name}`,
      input: img(`${c.dir}/input.png`),
      truth: img(`${c.dir}/clean.png`),
      outputs: { ...Object.fromEntries(Object.entries(c.outputs).map(([id, o]) => [id, img(o.image, o)])), ...largeOutputs(`erase-${kind}-${name}`) },
    }
  })
)

export const editingCategories: EditCategory[] = [
  {
    id: 'erase',
    label: '删除',
    claim: 'LaMa 最好：字幕、水印、播放键基本看不出痕迹',
    scoring:
      '干净原图上人为加字幕、水印、笔刷挖洞，补完和原图比；LPIPS 越低越接近人眼感受。小模型给遮罩，大模型只给一句话；大模型慢，只跑了看图这 6 张，表里都按这 6 张算平均；大模型整张重画，LPIPS、SSIM 天然吃亏',
    subset: true,
    metrics: [
      { key: 'lpips', label: 'LPIPS↓', digits: 4 },
      { key: 'mpsnr', label: '补全区 PSNR↑', digits: 1 },
      { key: 'ssim', label: 'SSIM↑', digits: 3 },
      { key: 'ms', label: '每张 ms', digits: 0 },
    ],
    methods: methods(Object.fromEntries(Object.entries(eraseReport.methods).map(([k, v]) => [k, v.all])), {
      opencv: { name: 'OpenCV 修补', base: true, verdict: 'weak', note: '传统算法，留下糊斑和横向拖影' },
      lama: { name: 'LaMa', verdict: 'best', note: '几乎看不出痕迹；偶尔在字的位置补出像字的纹理' },
      mat: { name: 'MAT', verdict: 'ok', note: '只吃 512 尺寸，挖洞处留下灰色残影' },
      'flux3-klein': { name: 'FLUX 3 Klein', verdict: 'good', note: '不用遮罩，水印、播放键去得干净；压在字上的地方会编出假字，整张颜色略偏' },
    }),
    rows: eraseRows,
  },
  {
    id: 'cutout',
    label: '抠图',
    claim: 'BiRefNet 最准，细线也抠得出；Apple Vision 只认显眼主体',
    scoring: 'DIS5K 的人工精细蒙版当答案，比重合度 IoU；ISNet、BiRefNet 训练用过同数据集的训练部分，分数会偏高一些',
    metrics: [
      { key: 'iou', label: 'IoU↑', digits: 3 },
      { key: 'mae', label: 'MAE↓', digits: 4 },
      { key: 'f', label: 'F 值↑', digits: 3 },
      { key: 'ms', label: '每张 ms', digits: 0 },
    ],
    methods: methods(cutoutReport.methods, {
      'apple-vision': { name: 'Apple Vision', verdict: 'weak', note: '最快、系统自带；杂乱场景直接给空蒙版，有明确主体时很准' },
      u2net: { name: 'u2net（5 月用的）', verdict: 'weak', note: '抓错区域、边缘发糊' },
      'isnet-general-use': { name: 'ISNet', verdict: 'good', note: '快，细节好；训练用过同数据集，分数偏高' },
      'birefnet-general-lite': { name: 'BiRefNet 轻量版', verdict: 'good', note: '和完整版接近，快近一倍' },
      'birefnet-general': { name: 'BiRefNet', verdict: 'best', note: '细栏杆、管子都和人工蒙版几乎一样；最慢' },
      ben3: { name: 'BEN3', verdict: 'good', note: '和 BiRefNet 接近' },
    }),
    rows: cutoutReport.cases.slice(0, 4).map(c => ({
      name: c.name.split('-').slice(1, 4).join(' '),
      input: img(c.image),
      truth: img(c.truth),
      outputs: Object.fromEntries(Object.entries(c.outputs).map(([id, o]) => [id, img(o.mask, o)])),
    })),
  },
  {
    id: 'upscale',
    label: '放大',
    claim: '要还原用 SwinIR，要看着锐利用 Real-ESRGAN',
    scoring: '原图缩小 4 倍再放大回去，和原图比；这种标准缩小方式对 SwinIR 经典版有利，真实糊图更偏向 GAN 类',
    metrics: [
      { key: 'psnr', label: 'PSNR↑', digits: 1 },
      { key: 'lpips', label: 'LPIPS↓', digits: 3 },
      { key: 'musiq', label: '无参考画质↑', digits: 1 },
      { key: 'ms', label: '每张 ms', digits: 0 },
    ],
    methods: methods(upscaleReport.methods, {
      bicubic: { name: '双三次插值', base: true, verdict: 'weak', note: '明显糊' },
      realesrgan: { name: 'Real-ESRGAN', verdict: 'good', note: '锐利，但石材纹理被抹成画的感觉' },
      swinir: { name: 'SwinIR 经典版', verdict: 'best', note: '最接近原图，略软' },
      'swinir-gan': { name: 'SwinIR GAN 版', verdict: 'good', note: '锐利，细节部分是编的' },
    }),
    rows: upscaleReport.cases
      .filter((_, i) => i % 6 === 0)
      .map(c => ({
        name: c.name,
        input: img(c.input),
        truth: img(c.truth),
        outputs: Object.fromEntries(Object.entries(c.outputs).map(([id, o]) => [id, img(o.image, o)])),
      })),
  },
  {
    id: 'face',
    label: '修脸',
    claim: 'CodeFormer 又快又稳；Klein 最像照片；GFPGAN 最好看但会换人',
    scoring:
      'CelebA 有高清原图：比画质，再用人脸识别比“还是不是同一人”（同一人约 0.97，不同人约 0.08）；WIDER 是真实低清，只看无参考画质。表里按看图这 5 张算平均，能比“像本人”的只有 3 张，差 0.01 不算数；小模型跑满 20 张时 CodeFormer 最像',
    subset: true,
    metrics: [
      { key: 'identity', label: '像本人↑', digits: 3 },
      { key: 'lpips', label: 'LPIPS↓', digits: 3 },
      { key: 'musiq', label: '无参考画质↑', digits: 1 },
      { key: 'ms', label: '每张 ms', digits: 0 },
    ],
    methods: methods(Object.fromEntries(Object.entries(faceReport.methods).map(([k, v]) => [k, v.celeba])), {
      none: { name: '不处理', base: true, sameAsInput: true, verdict: 'weak', note: '测试用的低清脸降质很重' },
      gfpgan: { name: 'GFPGAN v1.4', verdict: 'ok', note: '画面最干净，但有一张把戴牛仔帽的老人修成了年轻女性' },
      codeformer: { name: 'CodeFormer', verdict: 'best', note: '年龄、五官最贴近原图' },
      restoreformer: { name: 'RestoreFormer', verdict: 'weak', note: '多张脸扭曲' },
      'flux3-klein': { name: 'FLUX 3 Klein', verdict: 'good', note: '最像照片，真实低清那两张最自然；糊得太重时背景还糊着，头发里留脏色' },
    }),
    rows: faceReport.cases
      .filter((c, i) => (c.truth ? i < 3 : i >= 20 && i < 22))
      .map((c, i) => ({
        name: c.truth ? `CelebA 人为降质 ${i + 1}` : `WIDER 真实低清 ${i - 2}`,
        input: img(c.input),
        truth: c.truth ? img(c.truth) : undefined,
        outputs: { ...Object.fromEntries(Object.entries(c.outputs).map(([id, o]) => [id, img(o.image, o)])), ...largeOutputs(`face-${c.name}`) },
      })),
  },
  {
    id: 'colorize',
    label: '上色',
    claim: 'DDColor 完整版颜色自然；轻量版快 5 倍但会配错色',
    scoring: '彩色原图转黑白再上色，和原图比；上色本来有多种合理答案，以人眼为主，另看鲜艳度（原图平均约 39）。表里按看图这 4 张算平均',
    subset: true,
    metrics: [
      { key: 'lpips', label: 'LPIPS↓', digits: 3 },
      { key: 'colorfulness', label: '鲜艳度', digits: 1 },
      { key: 'ms', label: '每张 ms', digits: 0 },
    ],
    methods: methods(colorizeReport.methods, {
      gray: { name: '黑白原样', base: true, sameAsInput: true, verdict: 'weak', note: '基线' },
      ddcolor: { name: 'DDColor', verdict: 'good', note: '湖景、夜景自然；腊肉偏红' },
      'ddcolor-tiny': { name: 'DDColor 轻量版', verdict: 'ok', note: '分数略好，但把一盘肉配成了绿色' },
      'flux3-klein': { name: 'FLUX 3 Klein', verdict: 'good', note: '腊肉、火腿的颜色最合理；夜景的树偏黄绿，衣服、招牌大多留白' },
    }),
    rows: ['food-02', 'lake-02', 'night-02', 'old-town-01'].map(name => {
      const c = colorizeReport.cases.find(item => item.name === name)
      return {
        name,
        input: img(c.input),
        truth: img(c.truth),
        outputs: { ...Object.fromEntries(Object.entries(c.outputs).map(([id, o]) => [id, img(o.image, o)])), ...largeOutputs(`colorize-${name}`) },
      }
    }),
  },
]

// 真实图去字：Apple Vision 找字 → LaMa 补 → 再找字
export const detext = {
  before: detextReport.before,
  after: detextReport.after,
  removed: detextReport.removed,
  ms: Math.round(detextReport.cases.reduce((sum, c) => sum + c.ms, 0) / detextReport.cases.length),
  rows: detextReport.cases.map(c => ({
    name: c.input
      .split('/')
      .pop()
      .replace('.input.png', '')
      .replace(/^([a-z-]+?)-\1-/, '$1-'),
    before: c.before,
    after: c.after,
    input: img(c.input),
    output: img(c.output),
  })),
}
