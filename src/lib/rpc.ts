// 调试用 RPC：只在 pnpm dev 下有，由 scripts/editing/vite-worker.ts 转给 Python 常驻进程；打分直接读写文件
export async function rpc<T>(method: string, params?: unknown): Promise<T> {
  const res = await fetch('/rpc', { method: 'POST', body: JSON.stringify({ method, params }) })
  const data = await res.json()
  if (data.error) throw new Error(data.error)
  return data.result
}
