// 视频流水线每一步
export const videoSteps = [
  { name: '切镜头', who: '自适应检测 / TransNetV2', how: '算法比相邻帧颜色差，突变就切；TransNetV2 是 31MB 的小模型，专认转场' },
  { name: '每段取一帧', who: 'ffmpeg', how: '取每段中间一帧；超过 10 秒的长镜头每 10 秒补一帧' },
  { name: '去重', who: 'SigLIP 2', how: '把每帧变成向量，和已留下的帧相似度 ≥ 0.9 就算重复' },
  { name: '每张一句话', who: 'Qwen3.5-2B', how: '逐张看留下的代表帧，各写一句中文' },
  { name: '整段概括', who: 'Qwen3.5-2B', how: '一次看 8 张均匀挑出的代表帧，写几句话说讲了什么、有几个场景' },
]
