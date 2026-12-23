# AI Image

AI 图像工程工作区：在本机试生图、图片编辑、图片和视频理解的模型，留下脚本、测试题、报告和一个看板

## 目录

```text
ai-image/
├── src/                        # 视觉看板（Vite + React + shadcn）
├── scripts/
│   ├── generation/             # 生图：批量跑、核对图里的字
│   ├── editing/                # 图片编辑
│   ├── vision/  video/         # 图片、视频理解
│   └── assets/                 # 素材后处理：拆图、去背景
├── data/
│   ├── input/                  # 测试题和公开样本
│   ├── outputs/                # 生成产物，不入库
│   └── reports/                # 报告和测试结果
├── configs/                    # 后处理参数、模型清单
└── models/                     # 指向缓存的软链接，不入库
```

## 展示页

给自己快速看的视觉看板：左侧固定目录，每个子页面只讲一个结论，配图和对比，不是文档站。开发服务直接读本地 `data/`，不复制物料

```bash
pnpm install
pnpm dev
```

打开 http://127.0.0.1:5184 。子页面在 `src/pages/`，图片路径和结论在 `src/data/`，目录在 `src/app.tsx` 的 `pages`。想看什么再加一页。生成产物不入库，新 clone 下来图片是空的

## 生图

```bash
pnpm generation:run --limit 1   # 每个模型先试 1 张
pnpm generation:run             # 全部跑完，可断点续跑
```

测试题在 [`data/input/prompts/generation/`](data/input/prompts/generation/)，输出在 `data/outputs/generation/{模型}/`

大模型优先放在 Hugging Face、ModelScope 或引擎自己的缓存里。项目根目录下的 `models/` 只做短名字软链接视图，避免把大模型权重塞进项目目录。
