import type { Img } from './editing-image'
import { detext, editingCategories, type EditCategory } from './editing'
import { instructCase, instructModels } from './editing-instruct'
import type { Verdict } from './verdict'

// 图片编辑页的能力清单：按“想做什么”只排一遍，小模型、大模型都是同一能力下的可选项

export type EditOutput = { id: string; label: string; image: Img; verdict?: Verdict; note?: string }

export type EditCase = {
  id: string
  label: string
  input: Img
  refs: Img[]
  outputs: EditOutput[]
  prompt?: string
  verdict?: Verdict
  pick: string // 默认看哪个输出
}

export type Ability = { id: string; label: string; pick: string; cases: EditCase[]; category?: EditCategory }

// 有分数的类别：各方法并排，原图当答案
function scored(id: string, names?: string[]): EditCase[] {
  const category = editingCategories.find(item => item.id === id)
  return category.rows.map((row, i) => {
    const outputs: EditOutput[] = category.methods
      .filter(method => !method.sameAsInput && row.outputs[method.id])
      .map(method => ({ id: method.id, label: method.name, image: row.outputs[method.id], verdict: method.verdict, note: method.note }))
    const best = outputs.find(item => item.verdict === 'best') ?? outputs.find(item => item.verdict === 'good')
    if (row.truth) outputs.push({ id: 'truth', label: '答案', image: row.truth })
    return { id: String(i + 1), label: names?.[i] ?? row.name, input: row.input, refs: [], outputs, pick: best.id }
  })
}

// 一句话改图：每条单独判断，默认看最后一个输出（有 LoRA 的是加了 LoRA 的）
function instructed(...ids: string[]): EditCase[] {
  return ids.map(id => {
    const c = instructCase(id)
    const models = Object.keys(c.outputs)
    const last = models.at(-1)
    const outputs = models.map(model => ({
      id: model,
      label: instructModels[model],
      image: c.outputs[model],
      verdict: model === last ? c.verdict : (c.plain ?? c.verdict),
      note: model === last ? c.note : undefined,
    }))
    return { id, label: c.label, input: c.input, refs: c.refs, outputs, prompt: c.prompt, verdict: c.verdict, pick: last }
  })
}

const category = (id: string) => editingCategories.find(item => item.id === id)

const detextNames: Record<string, string> = { food: '餐馆', map: '地图', menu: '菜单', 'old-town': '古城', receipt: '小票', sign: '路牌' }

export const abilities: Ability[] = [
  {
    id: 'erase',
    label: '删除',
    pick: '圈得出来用 LaMa，只能用嘴说就用 Klein',
    category: category('erase'),
    cases: [
      ...scored('erase', ['餐馆字幕', '菜单字幕', '湖边水印', '长城水印', '夜景涂抹', '路牌涂抹']),
      ...instructed('gedit-subject-remove-ea887a20', 'gedit-subject-remove-87528670', 'gedit2-enhancement_000046', 'gedit2-enhancement_000044'),
    ],
  },
  {
    id: 'detext',
    label: '去字',
    pick: 'Apple Vision 找字，LaMa 补',
    cases: detext.rows.map(row => ({
      id: row.name,
      label: row.name.replace(/^(.+)-(\d+)$/, (_, kind, n) => `${detextNames[kind] ?? kind} ${Number(n)}`),
      input: row.input,
      refs: [],
      outputs: [{ id: 'detext', label: 'Apple Vision + LaMa', image: row.output, note: `${row.before} 个字，去完剩 ${row.after} 个` }],
      pick: 'detext',
    })),
  },
  { id: 'cutout', label: '抠图', pick: 'BiRefNet', category: category('cutout'), cases: scored('cutout', ['挂钟', '架子', '眼镜', '管道']) },
  { id: 'upscale', label: '放大', pick: '要还原用 SwinIR，要锐利用 Real-ESRGAN', category: category('upscale'), cases: scored('upscale') },
  {
    id: 'face',
    label: '修脸',
    pick: 'CodeFormer，单张精修用 Klein',
    category: category('face'),
    cases: scored('face', ['人为弄糊 1', '人为弄糊 2', '人为弄糊 3', '真实低清 1', '真实低清 2']),
  },
  {
    id: 'colorize',
    label: '上色',
    pick: 'DDColor，配错色再用 Klein',
    category: category('colorize'),
    cases: [...scored('colorize', ['火腿', '湖边', '夜景', '腊肉铺']), ...instructed('gedit2-line2image_000020')],
  },
  { id: 'expand', label: '扩图', pick: 'Klein，要加扩图 LoRA', cases: instructed('expand-buddha-tall', 'expand-lake-wide', 'gedit2-camera_motion_000004') },
  {
    id: 'look',
    label: '改外观',
    pick: 'Klein，换材质不行',
    cases: instructed('gedit-motion_change-06ec0c59', 'gedit-color_alter-f437c739', 'gedit-ps_human-6ffe2a7e', 'gedit-material_alter-46090cab'),
  },
  {
    id: 'text',
    label: '改字',
    pick: '几个字用 Klein，整图翻译不行',
    cases: instructed('gedit-text_change-f4f263ee', 'gedit-text_change-853bc02c', 'gedit2-in_image_text_translation_000007', 'gedit2-chart_editing_000009'),
  },
  {
    id: 'scene',
    label: '换背景·风格',
    pick: 'Klein，要挑图',
    cases: instructed('gedit2-hybrid_000008', 'gedit-background_change-10082563', 'gedit2-openset_000060', 'gedit-style_change-84111b91', 'gedit-tone_transfer-5c01bd87'),
  },
  { id: 'merge', label: '多图合成', pick: 'Klein，小字会糊', cases: instructed('reference-cat-sofa', 'reference-logo-bus') },
  {
    id: 'object',
    label: '加换挪',
    pick: '都不稳',
    cases: instructed('gedit2-size_adjustment_000015', 'gedit2-relation_change_000018', 'gedit-subject-add-cbb6a144', 'gedit-subject-replace-a88fd018'),
  },
]
