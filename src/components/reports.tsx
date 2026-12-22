import { KindMarks } from '@/components/model-kind'
import type { ReportSection } from '@/components/report-table'
import { VerdictIcon } from '@/components/verdict-icon'
import { appleVisionChecks } from '@/data/apple-vision'
import { captionRuns } from '@/data/caption'
import { batchTime, classifyRuns } from '@/data/classify'
import { detext, type EditCategory, type EditMethod } from '@/data/editing'
import { abilities, type Ability } from '@/data/editing-abilities'
import { picks } from '@/data/picks'
import type { Verdict } from '@/data/verdict'
import { clock, detectorIds, detectorNames, videos, type DetectorId } from '@/data/video'
import { videoSteps } from '@/data/video-steps'

const kind = (name: string) => (
  <span className='flex gap-2'>
    <KindMarks name={name} />
  </span>
)
const verdict = (value?: Verdict) => (value ? <VerdictIcon verdict={value} /> : '—')
const cold = (value?: number | 'pending') => (value === 'pending' ? '待重测' : value ? `${value}s` : '—')

// 图片编辑：有分数的能力各一张表
function scoreSection(ability: Ability): ReportSection {
  const { category } = ability
  return {
    id: ability.id,
    title: ability.label,
    pick: ability.pick,
    note: category.scoring,
    head: ['方法', '类型', '评价', ...category.metrics.map(metric => metric.label), '人眼看'],
    rows: category.methods.map(method => [
      method.name,
      method.base && !category.rows.some(row => row.outputs[method.id]) ? '基线' : kind(method.name),
      verdict(method.verdict),
      ...category.metrics.map(metric => score(category, method, metric.key)?.toFixed(metric.digits ?? 2) ?? '—'),
      method.note,
    ]),
  }
}

// 某方法的一项分数：subset 时按看图这几张的逐张分数现算平均，否则用报告里的全量平均
function score(category: EditCategory, method: EditMethod, key: string) {
  if (!category.subset) return method.scores?.[key]
  const values = category.rows.map(row => row.outputs[method.id]?.scores?.[key]).filter(value => typeof value === 'number')
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : undefined
}

const detextSection: ReportSection = {
  id: 'detext',
  title: '去字',
  pick: abilities.find(ability => ability.id === 'detext').pick,
  head: ['方法', '类型', '原来', '去完剩', '每张 ms'],
  rows: [['Apple Vision + LaMa', kind('Apple Vision + LaMa'), `${detext.before} 个字`, `${detext.after} 个字`, detext.ms]],
}

// 一句话改图：没有分数，逐条人眼看
const instructSection: ReportSection = {
  id: 'instruct',
  title: '一句话改图',
  note: '全部由 FLUX 3 Klein 跑，图多来自公开评测集 GEdit-Bench，好坏是人看的',
  head: ['想做什么', '用例', '评价', '人眼看'],
  rows: abilities.flatMap(ability => ability.cases.filter(item => item.prompt).map(item => [ability.label, item.label, verdict(item.verdict), item.outputs.at(-1).note ?? '—'])),
}

const classifySection: ReportSection = {
  id: 'classify',
  title: '分类',
  pick: picks.classify,
  note: '同 30 张旅游图、10 个中文类别；估 200 张 = 冷启动一次 + 200 × 每张',
  head: ['模型', '类型', '评价', '方式', '优点', '问题', '分对', '冷启动', '每张耗时', '估 200 张'],
  rows: classifyRuns.map(run => [
    run.name,
    kind(run.name),
    verdict(run.verdict),
    run.way,
    run.pros,
    run.cons,
    `${run.hits}/${run.total}`,
    cold(run.coldS),
    `${run.ms}ms`,
    batchTime(run.coldS, run.ms),
  ]),
}

const captionSection: ReportSection = {
  id: 'caption',
  title: '一句话描述',
  pick: picks.caption,
  note: '同 30 张旅游图，要求一句中文描述 + 从 10 个类别里选一个；描述好坏是人看的，没有分数',
  head: ['模型', '类型', '评价', '优点', '问题', '类别分对', '平均字数', '体积', '冷启动', '每张耗时', '估 200 张'],
  rows: captionRuns.map(run => [
    run.name,
    kind(run.name),
    verdict(run.verdict),
    run.pros,
    run.cons,
    `${run.hits}/${run.total}`,
    `${run.chars} 字`,
    run.size,
    cold(run.coldS),
    `${run.ms}ms`,
    batchTime(run.coldS, run.ms),
  ]),
}

const appleSection: ReportSection = {
  id: 'apple-vision',
  title: 'Apple Vision',
  pick: picks.appleVision,
  note: '30 张旅游图，耗时是单张平均',
  head: ['能力', '评价', '效果', '每张耗时'],
  rows: appleVisionChecks.map(check => [check.name, verdict(check.verdict), check.note, `${check.ms}ms`]),
}

const cutVerdicts: Record<DetectorId, Verdict> = { content: 'ok', adaptive: 'good', transnet: 'best' }
const bbc = videos.find(video => video.truth)

const videoSections: ReportSection[] = [
  {
    id: 'cut',
    title: '切镜头',
    pick: picks.video,
    note: `BBC 纪录片，48 分钟、人工标了 ${bbc.truth.length} 个切点；综合分（F1）1 最好`,
    head: ['方法', '类型', '评价', '综合分（F1）', '切对', '漏掉', '耗时'],
    rows: detectorIds.map(id => {
      const run = bbc.runs[id]
      return [
        detectorNames[id],
        kind(detectorNames[id]),
        verdict(cutVerdicts[id]),
        run.score.f1,
        `${Math.round(run.score.precision * 100)}%`,
        `${Math.round((1 - run.score.recall) * 100)}%`,
        `${Math.round(run.seconds)} 秒`,
      ]
    }),
  },
  {
    id: 'frames',
    title: '压成几张图',
    head: ['视频', '时长', '镜头段', '剩几张', '总耗时'],
    rows: videos.map(video => [
      video.title,
      clock(video.duration),
      video.frames.scenes.length,
      video.frames.reps.length,
      `${Math.round(Object.values(video.frames.timing).reduce((sum, value) => sum + value, 0))} 秒`,
    ]),
  },
  {
    id: 'steps',
    title: '每一步谁来做',
    head: ['步骤', '谁来做', '类型', '怎么做'],
    rows: videoSteps.map(step => [step.name, step.who, kind(step.who), step.how]),
  },
]

// 报告清单：每份几块表，和侧边栏的专题对应
export const reports: { id: string; label: string; sections: ReportSection[] }[] = [
  {
    id: 'editing',
    label: '图片编辑',
    sections: [...abilities.flatMap(ability => (ability.id === 'detext' ? detextSection : ability.category ? scoreSection(ability) : [])), instructSection],
  },
  { id: 'classify', label: '分类', sections: [classifySection] },
  { id: 'caption', label: '一句话描述', sections: [captionSection] },
  { id: 'apple-vision', label: 'Apple Vision', sections: [appleSection] },
  { id: 'video', label: '视频理解', sections: videoSections },
]
