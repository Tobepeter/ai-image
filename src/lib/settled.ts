import { useEffect, useRef, useState } from 'react'
import { fileUrl } from '@/lib/file'

// 换图不闪：新图没下完就先留着旧画面，下完后图、名牌、排法一次换上
export function useSettled<T>(value: T, srcs: string[]) {
  const key = srcs.join('\n')
  const [loadedKey, setLoadedKey] = useState(key)
  const last = useRef(value)
  const ready = loadedKey === key || srcs.every(src => cache.get(src)?.complete)

  useEffect(() => {
    if (ready) last.current = value
  })

  useEffect(() => {
    let stale = false
    // 加载失败也放行，交给图片组件显示缺图
    Promise.all(key.split('\n').filter(Boolean).map(load)).then(() => {
      if (!stale) setLoadedKey(key)
    })
    return () => {
      stale = true
    }
  }, [key])

  return ready ? value : last.current
}

// 提前下图：第一次点开也不会晚一步冒出来
export function preload(srcs: string[]) {
  srcs.forEach(load)
}

// 最近看过的图留在内存里，切回来直接显示
const cache = new Map<string, HTMLImageElement>()
const cacheLimit = 200

function load(src: string) {
  const image = cache.get(src) ?? new Image()
  // 重新放到末尾，最久没用的先丢
  cache.delete(src)
  cache.set(src, image)
  if (cache.size > cacheLimit) cache.delete(cache.keys().next().value)
  if (!image.src) image.src = fileUrl(src)
  if (image.complete) return Promise.resolve()
  return new Promise<void>(resolve => {
    image.addEventListener('load', () => resolve(), { once: true })
    image.addEventListener('error', () => resolve(), { once: true })
  })
}
