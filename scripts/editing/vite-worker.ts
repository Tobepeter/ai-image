import { spawn, type ChildProcessWithoutNullStreams } from 'child_process'
import path from 'path'
import readline from 'readline'
import type { Plugin } from 'vite'

// 图片编辑调试入口：开发服务上挂 /rpc，第一次调用才拉起 Python 常驻进程（stdin / stdout 通信，不占端口），闲置太久整个关掉
const idleMs = 15 * 60 * 1000
const deps = ['torch==2.8.*', 'torchvision==0.23.*', 'spandrel', 'spandrel_extra_arches', 'pillow', 'numpy', 'huggingface_hub', 'rembg[cpu]']

export function editingWorker(): Plugin {
  let child: ChildProcessWithoutNullStreams
  let ready: Promise<void>
  let timer: NodeJS.Timeout
  let nextId = 0
  const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>()

  // 拉起进程，等它打印 ready
  function start() {
    const dir = path.resolve(import.meta.dirname)
    child = spawn('uv', ['run', ...deps.flatMap(d => ['--with', d]), 'python', 'worker.py'], { cwd: dir })
    ready = new Promise((resolve, reject) => {
      child.stderr.on('data', buf => {
        const text = String(buf)
        process.stderr.write(`[editing] ${text}`)
        if (text.includes('worker ready')) resolve()
      })
      child.on('exit', code => {
        reject(new Error(`进程退出 ${code}`))
        for (const p of pending.values()) p.reject(new Error(`进程退出 ${code}`))
        pending.clear()
        child = undefined
      })
    })
    readline.createInterface({ input: child.stdout }).on('line', line => {
      const msg = JSON.parse(line)
      const p = pending.get(msg.id)
      pending.delete(msg.id)
      if (msg.error) p?.reject(new Error(msg.error))
      else p?.resolve(msg.result)
    })
  }

  function stop() {
    child?.kill()
    child = undefined
  }

  async function call(method: string, params: unknown) {
    if (!child) start()
    clearTimeout(timer)
    timer = setTimeout(stop, idleMs)
    await ready
    const id = ++nextId
    const result = new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
    child.stdin.write(JSON.stringify({ id, method, params }) + '\n')
    return result
  }

  return {
    name: 'editing-worker',
    apply: 'serve',
    configureServer(server) {
      server.httpServer?.on('close', stop)
      server.middlewares.use('/rpc', (req, res) => {
        let body = ''
        req.on('data', chunk => (body += chunk))
        req.on('end', async () => {
          const { method, params } = JSON.parse(body || '{}')
          res.setHeader('content-type', 'application/json')
          try {
            const result = await call(method, params)
            res.end(JSON.stringify({ result }))
          } catch (error) {
            res.end(JSON.stringify({ error: (error as Error).message }))
          }
        })
      })
    },
  }
}
