import { appleVisionChecks } from './apple-vision'
import { captionRuns } from './caption'
import { batchTime, classifyRuns } from './classify'
import { detext, type EditCategory, type EditMethod } from './editing'
import { abilities, type Ability } from './editing-abilities'
import type { Img } from './editing-image'
import { genCases, genModels, genPick, wordTotal } from './generation'
import { picks } from './picks'
import type { Verdict } from './verdict'
import { clock, detectorIds, detectorNames, videos, type DetectorId } from './video'
import { videoSteps } from './video-steps'

// 报告：一份调研一条；中间只画条形，文字都放 facts，选中才显示

export type ReportItem = {
  id: string
  name: string
  kind?: string // 按哪个名字标类型，默认用 name
  verdict?: Verdict
  bars?: (Bar | undefined)[] // 和 columns 一一对应，没测为空
  facts: { label: string; text: string }[]
  image?: Img // 有图就排成图墙
}

export type Bar = { value: number; text: string }

export type Report = {
  id: string
  label: string
  pick?: string
  how?: string // 怎么测的
  columns: string[]
  items: ReportItem[]
}

const time = (ms: number): Bar => ({ value: ms, text: ms < 1000 ? `${Math.round(ms)} 毫秒` : ms < 60000 ? `${(ms / 1000).toFixed(1)} 秒` : `${(ms / 60000).toFixed(1)} 分钟` })
const cold = (value?: number | 'pending') => (value === 'pending' ? '待重测' : value ? `${value} 秒` : '—')

// 每类挑一项最能说明问题的分数画条，其余放右栏
const mainMetrics: Record<string, { key: string; label: string; text: (value: number) => string }> = {
  erase: { key: 'lpips', label: '和原图的差距，越短越好', text: value => value.toFixed(3) },
  cutout: { key: 'iou', label: '抠准多少', text: value => `${Math.round(value * 100)}%` },
  upscale: { key: 'lpips', label: '和原图的差距，越短越好', text: value => value.toFixed(3) },
  face: { key: 'identity', label: '像不像本人，1 最像', text: value => value.toFixed(2) },
  colorize: { key: 'lpips', label: '和原图的差距，越短越好', text: value => value.toFixed(3) },
}

function scoredReport(ability: Ability): Report {
  const { category } = ability
  const main = mainMetrics[ability.id]
  return {
    id: ability.id,
    label: ability.label,
    pick: ability.pick,
    how: category.scoring,
    columns: [main.label, '每张耗时'],
    items: category.methods.map(method => {
      const value = score(category, method, main.key)
      const ms = score(category, method, 'ms')
      return {
        id: method.id,
        name: method.name,
        verdict: method.verdict,
        bars: [value === undefined ? undefined : { value, text: main.text(value) }, ms ? time(ms) : undefined],
        facts: [
          { label: '人眼看', text: method.note },
          ...category.metrics
            .filter(metric => metric.key !== main.key && metric.key !== 'ms')
            .map(metric => ({ label: metric.label, text: score(category, method, metric.key)?.toFixed(metric.digits ?? 2) ?? '—' })),
        ],
      }
    }),
  }
}

// 某方法的一项分数：subset 时按看图这几张的逐张分数现算平均，否则用报告里的全量平均
function score(category: EditCategory, method: EditMethod, key: string) {
  if (!category.subset) return method.scores?.[key]
  const values = category.rows.map(row => row.outputs[method.id]?.scores?.[key]).filter(value => typeof value === 'number')
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : undefined
}

const detextReport: Report = {
  id: 'detext',
  label: '去字',
  pick: abilities.find(ability => ability.id === 'detext').pick,
  how: `${detext.rows.length} 张真实旅游图，去完再找一遍字，数还剩几个`,
  columns: ['去掉多少字', '每张耗时'],
  items: [
    {
      id: 'detext',
      name: 'Apple Vision + LaMa',
      bars: [{ value: 1 - detext.after / detext.before, text: `${Math.round((1 - detext.after / detext.before) * 100)}%` }, time(detext.ms)],
      facts: [{ label: '字数', text: `原来 ${detext.before} 个，去完剩 ${detext.after} 个` }],
    },
  ],
}

// 一句话改图：没有分数，直接看成图
const instructReport: Report = {
  id: 'instruct',
  label: '一句话改图',
  pick: '扩图、改外观、改几个字可以用；翻译、换材质、加换挪不稳',
  how: '全部由 FLUX 3 Klein 跑，图多来自公开评测集 GEdit-Bench，好坏是人看的',
  columns: [],
  items: abilities.flatMap(ability =>
    ability.cases
      .filter(item => item.prompt)
      .map(item => {
        const output = item.outputs.at(-1)
        return {
          id: item.id,
          name: item.label,
          kind: output.label,
          verdict: item.verdict,
          image: output.image,
          facts: [
            { label: '指令', text: item.prompt },
            { label: '人眼看', text: output.note ?? '—' },
          ],
        }
      })
  ),
}

const genReport: Report = {
  id: 'generation',
  label: '生图',
  pick: genPick,
  how: `${genCases.length} 句中文提示词，同一个种子，1024×1024，每题一张；好坏和写字都是人看的`,
  columns: ['写对几个词', '每张耗时', '最多占内存'],
  items: genModels.map(model => ({
    id: model.id,
    name: model.name,
    verdict: model.verdict,
    bars: [{ value: model.words, text: `${model.words}/${wordTotal}` }, time(model.ms), { value: model.peakGb, text: `${model.peakGb} GB` }],
    facts: [
      { label: '优点', text: model.pros },
      { label: '问题', text: model.cons },
      { label: '最好的题', text: `${model.best} 题` },
      { label: '画坏的题', text: `${model.weak} 题` },
    ],
  })),
}

const classifyReport: Report = {
  id: 'classify',
  label: '分类',
  pick: picks.classify,
  how: '同 30 张旅游图、10 个中文类别；估 200 张 = 冷启动一次 + 200 × 每张',
  columns: ['分对几张', '每张耗时'],
  items: classifyRuns.map(run => ({
    id: run.name,
    name: run.name,
    verdict: run.verdict,
    bars: [{ value: run.hits, text: `${run.hits}/${run.total}` }, time(run.ms)],
    facts: [
      { label: '优点', text: run.pros },
      { label: '问题', text: run.cons },
      { label: '方式', text: run.way },
      { label: '冷启动', text: cold(run.coldS) },
      { label: '估 200 张', text: batchTime(run.coldS, run.ms) },
    ],
  })),
}

const captionReport: Report = {
  id: 'caption',
  label: '一句话描述',
  pick: picks.caption,
  how: '同 30 张旅游图，要求一句中文描述 + 从 10 个类别里选一个；描述好坏是人看的',
  columns: ['类别分对几张', '每张耗时', '体积'],
  items: captionRuns.map(run => ({
    id: run.id,
    name: run.name,
    verdict: run.verdict,
    bars: [{ value: run.hits, text: `${run.hits}/${run.total}` }, time(run.ms), { value: parseFloat(run.size), text: run.size }],
    facts: [
      { label: '优点', text: run.pros },
      { label: '问题', text: run.cons },
      { label: '平均字数', text: `${run.chars} 字` },
      { label: '冷启动', text: cold(run.coldS) },
      { label: '估 200 张', text: batchTime(run.coldS, run.ms) },
    ],
  })),
}

const appleReport: Report = {
  id: 'apple-vision',
  label: 'Apple Vision',
  pick: picks.appleVision,
  how: '30 张旅游图，耗时是单张平均',
  columns: ['每张耗时'],
  items: appleVisionChecks.map(check => ({ id: check.name, name: check.name, verdict: check.verdict, bars: [time(check.ms)], facts: [{ label: '效果', text: check.note }] })),
}

const cutVerdicts: Record<DetectorId, Verdict> = { content: 'ok', adaptive: 'good', transnet: 'best' }
const bbc = videos.find(video => video.truth)

const cutReport: Report = {
  id: 'cut',
  label: '切镜头',
  pick: picks.video,
  how: `BBC 纪录片，48 分钟、人工标了 ${bbc.truth.length} 个切点；综合分（F1）1 最好`,
  columns: ['综合分', '跑完整段'],
  items: detectorIds.map(id => {
    const run = bbc.runs[id]
    return {
      id,
      name: detectorNames[id],
      verdict: cutVerdicts[id],
      bars: [{ value: run.score.f1, text: String(run.score.f1) }, time(run.seconds * 1000)],
      facts: [
        { label: '切对', text: `${Math.round(run.score.precision * 100)}%` },
        { label: '漏掉', text: `${Math.round((1 - run.score.recall) * 100)}%` },
      ],
    }
  }),
}

const framesReport: Report = {
  id: 'frames',
  label: '压成几张图',
  how: '切镜头后每段取一帧，相似的只留一张',
  columns: ['镜头段', '最后剩几张', '总耗时'],
  items: videos.map(video => {
    const { scenes, reps, timing } = video.frames
    return {
      id: video.stem,
      name: video.title,
      bars: [{ value: scenes.length, text: `${scenes.length} 段` }, { value: reps.length, text: `${reps.length} 张` }, time(Object.values(timing).reduce((sum, value) => sum + value, 0) * 1000)],
      facts: [
        { label: '时长', text: clock(video.duration) },
        { label: '看点', text: video.note },
      ],
    }
  }),
}

const stepsReport: Report = {
  id: 'steps',
  label: '每一步谁来做',
  columns: [],
  items: videoSteps.map((step, i) => ({
    id: step.name,
    name: `${i + 1}. ${step.name}`,
    kind: step.who,
    facts: [
      { label: '谁来做', text: step.who },
      { label: '怎么做', text: step.how },
    ],
  })),
}

// 按业务分组
export const reportGroups: { label: string; options: Report[] }[] = [
  { label: '生图', options: [genReport] },
  { label: '图片编辑', options: [...abilities.flatMap(ability => (ability.id === 'detext' ? detextReport : ability.category ? scoredReport(ability) : [])), instructReport] },
  { label: '图片理解', options: [classifyReport, captionReport, appleReport] },
  { label: '视频理解', options: [cutReport, framesReport, stepsReport] },
]
