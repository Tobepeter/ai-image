// 模型类型约定：全站只有这四种，按名字开头认，新模型在这里登记
export const kindLabel = {
  special: '专用',
  general: '通用',
  system: '系统自带',
  algo: '算法',
}

export type ModelKind = keyof typeof kindLabel

const prefixes: Record<ModelKind, string[]> = {
  // 只会一件事
  special: [
    ...['LaMa', 'MAT', 'u2net', 'ISNet', 'BiRefNet', 'BEN3', 'rembg', 'SAM2', 'Real-ESRGAN', 'SwinIR', 'GFPGAN', 'CodeFormer', 'RestoreFormer', 'DDColor'],
    ...['Chinese-CLIP', 'SigLIP', 'TransNetV2', '像素 LoRA'],
  ],
  // 靠一句话指挥，什么都能试
  general: ['FLUX', 'SDXL', 'SD1.5', 'Qwen', 'InternVL', 'MiniCPM', 'SmolVLM', 'Moondream', 'Florence'],
  system: ['Apple Vision'],
  // 不是模型
  algo: ['OpenCV', '双三次', '纯色抠除', '内容检测', '自适应检测', 'ffmpeg'],
}

// 名字 → 类型；“A + B”这种组合每样都标，基线、答案没有类型
export function kindsOf(name: string) {
  const kinds = name.split(/ [+/] /).flatMap(part => (Object.keys(prefixes) as ModelKind[]).filter(kind => prefixes[kind].some(prefix => part.startsWith(prefix))))
  return [...new Set(kinds)]
}
