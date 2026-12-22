import { useSyncExternalStore } from 'react'
import type { Ratings } from '../../scripts/editing/ratings'
import { rpc } from '@/lib/rpc'

// 自己打的分：全站一份，存在 data/reports/ratings.json；只在 pnpm dev 下能存
let ratings: Ratings = {}
const listeners = new Set<() => void>()

function update(next: Ratings) {
  ratings = next
  listeners.forEach(listener => listener())
}

export async function loadRatings() {
  update(await rpc<Ratings>('ratings.get'))
}

// 先显示再保存，存失败就读回原来的
export async function rate(topic: string, method: string, id: string, score?: number) {
  update({ ...ratings, [topic]: { ...ratings[topic], [method]: { ...ratings[topic]?.[method], [id]: score } } })
  try {
    await rpc('ratings.set', { topic, method, id, score })
  } catch {
    await loadRatings()
  }
}

export function useRatings() {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => ratings
  )
}

// 某方法的平均分和张数，没打过为空
export function averageOf(ratings: Ratings, topic: string, method: string) {
  const scores = Object.values(ratings[topic]?.[method] ?? {}).filter(Boolean)
  return scores.length ? { score: scores.reduce((sum, value) => sum + value, 0) / scores.length, count: scores.length } : undefined
}
