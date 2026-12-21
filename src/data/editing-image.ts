import sizeTable from '../../data/reports/editing/sizes.json'

// 图片编辑看板用的图：路径 + 真实宽高 + 这张图自己的分数

export type Img = { src: string; width: number; height: number; scores?: Record<string, unknown> }

// 真实宽高来自 sizes.json（scripts/editing/image-sizes.py 生成），预览不给真实尺寸会拉扁
const sizes: Record<string, number[]> = sizeTable

export function img(src: string, scores?: Record<string, unknown>): Img {
  const [width, height] = sizes[src] ?? [1024, 1024]
  return { src, width, height, scores }
}
