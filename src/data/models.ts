import type { Verdict } from './verdict'

// 用过的模型按用途分组，组内按推荐程度排，耗时取自 data/reports/ 和 runs/*/ 的记录，体积是本机权重大小
export const modelGroups: ModelGroup[] = [
  {
    name: '生成',
    models: [
      { name: 'Ming-Image 0.2', task: '海报、写字、照片', mb: 29900, sec: 77, verdict: 'best', issue: '占内存 28GB' },
      { name: 'Z-Image-Turbo', task: '照片、像素素材', mb: 11000, sec: 63, verdict: 'good', issue: '不要的还会画' },
      { name: 'FLUX 3 Klein', task: '出图', mb: 9200, sec: 89, verdict: 'ok', issue: '中文字写错' },
    ],
  },
  {
    name: '识别',
    models: [
      { name: 'SigLIP 2', task: '旅游图分类', mb: 1500, sec: 0.013, verdict: 'best', issue: '用英文提示' },
      { name: 'Qwen3.5-2B', task: '分类 + 一句话中文', mb: 1750, sec: 0.63, verdict: 'best' },
      { name: 'Qwen3.5-4B', task: '一句话中文，最准', mb: 2900, sec: 1.04, verdict: 'good', issue: '慢一倍' },
      { name: 'MiniCPM-V 4.7 1B', task: '一句话中文', mb: 2700, sec: 0.44, verdict: 'good', issue: '不读票面' },
      { name: 'Apple Vision', task: '分流、OCR、场景标签', mb: 0, sec: 0.25, verdict: 'good', issue: '标签只到大类' },
      { name: 'Chinese-CLIP', task: '旅游图分类', mb: 750, sec: 0.022, verdict: 'ok', issue: '文字图分不清' },
      { name: 'InternVL3.5 1B', task: '一句话中文', mb: 1100, sec: 0.99, verdict: 'ok', issue: '比 2B 还慢' },
      { name: 'Qwen3.5-0.8B', task: '一句话中文', mb: 650, sec: 0.39, verdict: 'ok', issue: '常漏类别' },
      { name: 'Moondream2', task: '给素材起名', mb: 3600, sec: 3.22, verdict: 'good', issue: '只出英文' },
      { name: 'Qwen2.5-VL-3B', task: '问答', mb: 7000, sec: 7.1, verdict: 'good' },
      { name: 'SmolVLM2', task: '问答', mb: 8400, sec: 7.78, verdict: 'ok', issue: '最大最慢' },
      { name: 'Florence-2', task: '描述、检测框', mb: 444, sec: 1.33, verdict: 'ok', issue: '漏认一个' },
    ],
  },
  {
    name: '改图',
    models: [
      { name: 'LaMa', task: '删除、去字', mb: 196, sec: 0.24, verdict: 'best', issue: '要先圈出来' },
      { name: 'BiRefNet', task: '抠图', mb: 928, sec: 6.79, verdict: 'best', issue: '抠图里最慢' },
      { name: 'SwinIR 经典版', task: '放大 4 倍', mb: 65, sec: 0.48, verdict: 'best', issue: '略软' },
      { name: 'CodeFormer', task: '修脸', mb: 359, sec: 0.29, verdict: 'best' },
      { name: 'DDColor', task: '黑白上色', mb: 870, sec: 0.22, verdict: 'good', issue: '腊肉偏红' },
      { name: 'FLUX 3 Klein', task: '一句话改图', mb: 9200, sec: 135, verdict: 'good', issue: '慢，加换挪不稳' },
      { name: 'Real-ESRGAN', task: '放大 4 倍', mb: 64, sec: 0.25, verdict: 'good', issue: '石材像画' },
      { name: 'BiRefNet 轻量版', task: '抠图', mb: 214, sec: 2.13, verdict: 'good' },
      { name: 'BEN3', task: '抠图', mb: 414, sec: 2.43, verdict: 'good' },
      { name: 'ISNet', task: '抠图', mb: 170, sec: 0.39, verdict: 'good', issue: '分数偏高' },
      { name: 'SwinIR GAN 版', task: '放大 4 倍', mb: 64, sec: 0.44, verdict: 'good', issue: '细节是编的' },
      { name: 'DDColor 轻量版', task: '黑白上色', mb: 210, sec: 0.04, verdict: 'ok', issue: '配错色' },
      { name: 'GFPGAN v1.4', task: '修脸', mb: 332, sec: 0.1, verdict: 'ok', issue: '会换人' },
      { name: 'MAT', task: '删除', mb: 239, sec: 0.24, verdict: 'ok', issue: '有灰色残影' },
      { name: 'RestoreFormer', task: '修脸', mb: 277, sec: 0.18, verdict: 'weak', issue: '脸会扭曲' },
      { name: 'u2net', task: '抠图', mb: 168, sec: 0.15, verdict: 'weak', issue: '抓错区域' },
    ],
  },
  {
    name: '分割',
    models: [
      { name: 'SAM2 small', task: '框选切宝箱', mb: 176, sec: 0.46, verdict: 'good', issue: '要先给框' },
      { name: 'rembg u2netp', task: '自动去背景', mb: 4.4, sec: 6.47, verdict: 'weak', issue: '边缘发灰' },
    ],
  },
]

export type ModelGroup = {
  name: string
  models: ModelInfo[]
}

export type ModelInfo = {
  name: string
  task: string // 在本工程做了什么
  mb: number // 权重体积，0 表示系统自带
  sec: number // 单次耗时
  verdict: Verdict
  issue?: string
}
