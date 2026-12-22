// 各专题“用哪个”，专题页和报告页共用；图片编辑按能力写在 editing-abilities.ts
export const picks = {
  classify: 'SigLIP 2 + 英文提示：30 张对 29 张，每张 13ms',
  caption: '默认 Qwen3.5-2B，会读图里的字；要画面准换 4B，要快换 MiniCPM-V 1B',
  appleVision: '分出文字图、读印刷字，每张 0.25 秒；场景只认大类',
  video: '切镜头用自适应检测就够；TransNetV2 漏得最少，但慢 30 倍',
}
