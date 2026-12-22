import { useRef, useState } from 'react'
import { DataSheet } from '@/components/data-sheet'
import { LabChoice } from '@/components/lab-choice'
import { LabField } from '@/components/lab-field'
import { LabPanel } from '@/components/lab-panel'
import { ThumbGrid } from '@/components/thumb-grid'
import { VideoScores } from '@/components/video-scores'
import { clock, videoSourceRoot, videos, type VideoItem } from '@/data/video'
import { fileUrl } from '@/lib/file'
import { useQuery } from '@/lib/route'
import { useSettled } from '@/lib/settled'

// 视频快速理解：中间播放 + 当前画面一句话，右栏选视频、点代表帧跳转
export function VideoPage() {
  const [stem, setStem] = useQuery('video', videos[0].stem)
  const wanted = videos.find(item => item.stem === stem) ?? videos[0]
  // 封面下好再换，不闪黑
  const video = useSettled(wanted, [cover(wanted)])
  const player = useRef<HTMLVideoElement>(null)
  const [picked, setPicked] = useState({ stem: '', order: 0 })
  const order = picked.stem === video.stem ? picked.order : 0
  const items = coverage(video)
  const curr = items[order]

  // 点缩略图：选中并跳过去
  const pick = (id: string) => {
    setPicked({ stem: video.stem, order: Number(id) })
    player.current.currentTime = items[Number(id)].start
    player.current.play()
  }

  // 播放时选中跟着走
  const follow = (seconds: number) => {
    const next = items.findIndex(item => seconds >= item.start && seconds < item.end)
    if (next >= 0 && next !== order) setPicked({ stem: video.stem, order: next })
  }

  return (
    <>
      <section className='flex min-h-0 min-w-0 flex-1 flex-col'>
        <video
          key={video.stem}
          ref={player}
          src={fileUrl(`${videoSourceRoot}/${video.file}`)}
          poster={fileUrl(cover(video))}
          controls
          preload='metadata'
          className='min-h-0 w-full flex-1 bg-black object-contain'
          onTimeUpdate={event => follow(event.currentTarget.currentTime)}
        />
        {/* 当前画面一句话：固定高度，换句子不跳 */}
        <div className='flex h-20 shrink-0 gap-3 overflow-y-auto border-t p-4 text-sm leading-6'>
          <span className='font-medium tabular-nums'>{clock(curr.start)}</span>
          <p>{curr.scene.desc}</p>
        </div>
      </section>
      <LabPanel
        footer={
          <>
            <DataSheet button='整段概括' title={`${video.title} · 整段概括`}>
              <p className='leading-6 whitespace-pre-line'>{video.frames.summary.text.replaceAll('**', '')}</p>
            </DataSheet>
            <VideoScores />
          </>
        }
      >
        <LabChoice label='视频' value={wanted.stem} options={videos.map(item => ({ id: item.stem, label: item.title }))} change={setStem} />
        <LabField label='用哪个'>切镜头用自适应检测就够；TransNetV2 漏得最少，但慢 30 倍</LabField>
        <div className='grid gap-2'>
          代表帧 {items.length} 张
          <ThumbGrid key={video.stem} wide value={String(order)} change={pick} items={items.map((item, i) => ({ id: String(i), label: clock(item.start), image: { src: item.scene.image } }))} />
        </div>
      </LabPanel>
    </>
  )
}

function cover(video: VideoItem) {
  return video.frames.scenes[video.frames.reps[0]].image
}

// 每张代表帧覆盖的时间：从它开始，到下一张代表帧开始
function coverage(video: VideoItem) {
  const { reps, scenes } = video.frames
  return reps.map((index, order) => {
    const next = reps[order + 1]
    return {
      start: scenes[index].start / video.fps,
      end: next === undefined ? video.duration : scenes[next].start / video.fps,
      scene: scenes[index],
    }
  })
}
