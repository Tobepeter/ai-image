# AI 图像报告

这里存放图像生成、图像编辑和工作流实验的人工报告与观察记录。

报告里引用的生成图在 `data/outputs/` 下，不入库，按报告里的脚本和种子可以重跑；入库的只有 `data/outputs/reports/contact-sheets/` 里的拼图。本机带图浏览用工程自带的展示页（`pnpm dev`，端口 5184，见根目录 README）

## 当前报告

- 生图：`generation/timing.json`（耗时、峰值内存），评价和写字结果在 `src/data/generation.ts`，看板“生图”“报告”两页看
- [Sprite 后处理项目级工作区规划](./sprite-workspace-plan.md)：规划 sprite 输入批次、处理变体、透明图、散图、atlas、debug mask 和报告目录
- [Sprite 后处理实测：五道具图集](./sprite-item-sheet.md)：验证透明化、bbox、散图、atlas、rembg 兜底效果和自我验收结果
- [Dungeon 图集后处理实测](./dungeon-sheets.md)：验证棋盘格假透明背景移除、bbox、散图和 Qwen2.5-VL 内容识别
- [Sprite 后处理输出索引](./sprite-output-index.md)：集中查看 sprite 后处理预览图和关键产物路径
- [本地视觉模型安装验收](./model-install.md)：记录 Florence-2、SAM2、Qwen2.5-VL、Moondream2、SmolVLM2、rembg 的安装与缓存校验状态（5 月的记录；Florence-2、Qwen2.5-VL、Moondream2、SmolVLM2 的权重已删，重跑要先下载）

## 建议记录内容

- 输入材料：prompt、参考图、控制图、mask、seed、模型来源和授权备注
- 运行配置：模型文件、分辨率、步数、种子
- 输出文件：`data/outputs/{专题}/{模型}/{题号}.png`
- 观察结论：视觉质量、prompt 跟随、主体一致性、伪影、速度、内存占用和可复现性
