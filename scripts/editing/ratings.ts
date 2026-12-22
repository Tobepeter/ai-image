import { existsSync, readFileSync, writeFileSync } from 'fs'
import path from 'path'

// 看板上自己打的分：专题 → 方法 → 用例 → 1–5，存成文件可以入库；不记图片内容
const file = path.resolve(import.meta.dirname, '../../data/reports/ratings.json')

export type Ratings = Record<string, Record<string, Record<string, number>>>

function read(): Ratings {
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
}

export const ratingMethods: Record<string, (params: any) => Ratings> = {
  'ratings.get': read,
  // score 为空表示撤销
  'ratings.set': (params: { topic: string; method: string; id: string; score?: number }) => {
    const all = read()
    const scores = ((all[params.topic] ??= {})[params.method] ??= {})
    if (params.score) scores[params.id] = params.score
    else delete scores[params.id]
    writeFileSync(file, JSON.stringify(all, null, 2) + '\n')
    return all
  },
}
