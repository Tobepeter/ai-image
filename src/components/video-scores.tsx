import { DataSheet } from '@/components/data-sheet'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { VerdictIcon } from '@/components/verdict-icon'
import type { Verdict } from '@/data/verdict'
import { clock, detectorIds, detectorNames, videos } from '@/data/video'

const cutVerdicts: Record<string, Verdict> = { content: 'ok', adaptive: 'good', transnet: 'best' }

// 流水线每一步
const steps = [
  { name: '切镜头', who: '自适应检测 / TransNetV2', how: '算法比相邻帧颜色差，突变就切；TransNetV2 是 31MB 的小模型，专认转场' },
  { name: '每段取一帧', who: 'ffmpeg', how: '取每段中间一帧；超过 10 秒的长镜头每 10 秒补一帧' },
  { name: '去重', who: 'SigLIP 2', how: '把每帧变成向量，和已留下的帧相似度 ≥ 0.9 就算重复' },
  { name: '每张一句话', who: 'Qwen3.5-2B', how: '逐张看留下的代表帧，各写一句中文' },
  { name: '整段概括', who: 'Qwen3.5-2B', how: '一次看 8 张均匀挑出的代表帧，写几句话说讲了什么、有几个场景' },
]

// 视频分数：切镜头准不准、压成几张图、每一步谁来做
export function VideoScores() {
  const bbc = videos.find(video => video.truth)
  return (
    <DataSheet title='视频理解 · 分数' description={`切镜头用 BBC 纪录片测，48 分钟、人工标了 ${bbc.truth.length} 个切点；综合分（F1）1 最好`}>
      <div className='grid gap-6 xl:grid-cols-2'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>切镜头</TableHead>
              <TableHead>综合分（F1）</TableHead>
              <TableHead>切对</TableHead>
              <TableHead>漏掉</TableHead>
              <TableHead>耗时</TableHead>
              <TableHead>评价</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {detectorIds.map(id => {
              const run = bbc.runs[id]
              return (
                <TableRow key={id}>
                  <TableCell className='font-medium'>{detectorNames[id]}</TableCell>
                  <TableCell>{run.score.f1}</TableCell>
                  <TableCell>{Math.round(run.score.precision * 100)}%</TableCell>
                  <TableCell>{Math.round((1 - run.score.recall) * 100)}%</TableCell>
                  <TableCell>{Math.round(run.seconds)} 秒</TableCell>
                  <TableCell>
                    <VerdictIcon verdict={cutVerdicts[id]} />
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>视频</TableHead>
              <TableHead>时长</TableHead>
              <TableHead>镜头段</TableHead>
              <TableHead>剩几张</TableHead>
              <TableHead>总耗时</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {videos.map(video => (
              <TableRow key={video.stem}>
                <TableCell className='font-medium'>{video.title}</TableCell>
                <TableCell>{clock(video.duration)}</TableCell>
                <TableCell>{video.frames.scenes.length}</TableCell>
                <TableCell>{video.frames.reps.length}</TableCell>
                <TableCell>{Math.round(Object.values(video.frames.timing).reduce((sum, value) => sum + value, 0))} 秒</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>步骤</TableHead>
            <TableHead>谁来做</TableHead>
            <TableHead>怎么做</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {steps.map(step => (
            <TableRow key={step.name}>
              <TableCell className='font-medium'>{step.name}</TableCell>
              <TableCell>{step.who}</TableCell>
              <TableCell className='whitespace-normal'>{step.how}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </DataSheet>
  )
}
