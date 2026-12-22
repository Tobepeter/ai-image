import { spawn, type ChildProcessWithoutNullStreams } from 'child_process'
import path from 'path'
import readline from 'readline'
import type { Plugin } from 'vite'
import playground from './playground.json'
import { ratingMethods } from './ratings'

// 图片编辑调试入口：开发服务上挂 /rpc，第一次调用才拉起 Python 常驻进程（stdin / stdout 通信，不占端口），闲置太久整个关掉
const idleMs = 15 * 60 * 1000

// 两个进程：小模型要 torch 2.8（spandrel），指令改图的 mflux 要 torch 2.13 以上，装不到一起
const workers = {
  editing: { script: 'worker.py', deps: ['torch==2.8.*', 'torchvision==0.23.*', 'spandrel', 'spandrel_extra_arches', 'pillow', 'numpy', 'huggingface_hub', 'rembg[cpu]'] },
  gen: { script: 'gen-worker.py', deps: ['mflux', 'pillow', 'numpy'] },
}

export function editingWorker(): Plugin {
  const procs = Object.fromEntries(Object.entries(workers).map(([name, item]) => [name, new Worker(name, item.script, item.deps)]))
  const actions: Record<string, { label: string; worker?: string }> = playground.actions

  return {
    name: 'editing-worker',
    apply: 'serve',
    configureServer(server) {
      server.httpServer?.on('close', () => Object.values(procs).forEach(p => p.stop()))
      server.middlewares.use('/rpc', (req, res) => {
        let body = ''
        req.on('data', chunk => (body += chunk))
        req.on('end', async () => {
          const { method, params } = JSON.parse(body || '{}')
          res.setHeader('content-type', 'application/json')
          try {
            // 打分只读写文件，不用拉起模型进程
            if (ratingMethods[method]) return res.end(JSON.stringify({ result: ratingMethods[method](params) }))
            const worker = procs[actions[params?.action]?.worker ?? 'editing']
            res.end(JSON.stringify({ result: await worker.call(method, params) }))
          } catch (error) {
            res.end(JSON.stringify({ error: (error as Error).message }))
          }
        })
      })
    },
  }
}

// 一个 Python 常驻进程：用到才拉起，闲置 idleMs 关掉
class Worker {
  private child: ChildProcessWithoutNullStreams
  private ready: Promise<void>
  private timer: NodeJS.Timeout
  private nextId = 0
  private pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>()

  constructor(
    private name: string,
    private script: string,
    private deps: string[]
  ) {}

  async call(method: string, params: unknown) {
    if (!this.child) this.start()
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.stop(), idleMs)
    await this.ready
    const id = ++this.nextId
    const result = new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }))
    this.child.stdin.write(JSON.stringify({ id, method, params }) + '\n')
    return result
  }

  stop() {
    this.child?.kill()
    this.child = undefined
  }

  // 拉起进程，等它打印 ready
  private start() {
    const child = spawn('uv', ['run', ...this.deps.flatMap(d => ['--with', d]), 'python', this.script], { cwd: path.resolve(import.meta.dirname) })
    this.child = child
    this.ready = new Promise((resolve, reject) => {
      child.stderr.on('data', buf => {
        const text = String(buf)
        process.stderr.write(`[${this.name}] ${text}`)
        if (text.includes('worker ready')) resolve()
      })
      child.on('exit', code => {
        reject(new Error(`进程退出 ${code}`))
        for (const p of this.pending.values()) p.reject(new Error(`进程退出 ${code}`))
        this.pending.clear()
        if (this.child === child) this.child = undefined
      })
    })
    readline.createInterface({ input: child.stdout }).on('line', line => {
      const msg = JSON.parse(line)
      const p = this.pending.get(msg.id)
      this.pending.delete(msg.id)
      if (msg.error) p?.reject(new Error(msg.error))
      else p?.resolve(msg.result)
    })
  }
}
