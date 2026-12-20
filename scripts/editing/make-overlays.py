"""擦除测试数据：在干净原图上人为加字幕、水印 + 播放按钮、笔刷挖洞，原图就是标准答案

用法：uv run ... python scripts/editing/make-overlays.py
输入：data/input/samples/vision/ 的 30 张 Commons 图（缩到长边 1024）
输出：任务目录 samples/erase/{case}/ 下 clean.png、input.png、mask.png（遮罩白色是要补的地方）
"""

import json
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from common import rel, repo, samples

src = repo / 'data/input/samples/vision'
out = samples / 'erase'
font_path = '/System/Library/Fonts/STHeiti Medium.ttc'
rng = random.Random(42)

subtitles = ['这家店我愿称之为古城第一', '记得提前两小时去排队', '人均五十吃到扶墙出', '没有一个人要吗', '傍晚的光真的太绝了', '本地人才知道的小巷子']


def subtitle(image):
    # 短视频式中文字幕：白字黑边，底部居中
    w, h = image.size
    layer = Image.new('RGBA', image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    font = ImageFont.truetype(font_path, max(28, h // 16))
    text = rng.choice(subtitles)
    box = draw.textbbox((0, 0), text, font=font, stroke_width=4)
    x, y = (w - (box[2] - box[0])) // 2, int(h * 0.8)
    draw.text((x, y), text, font=font, fill=(255, 255, 255, 255), stroke_width=4, stroke_fill=(0, 0, 0, 255))
    return layer


def watermark(image):
    # 半透明账号水印 + 中间的播放按钮
    w, h = image.size
    layer = Image.new('RGBA', image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    font = ImageFont.truetype(font_path, max(20, h // 28))
    text = f'@旅行笔记 {rng.randint(10000, 99999)}'
    box = draw.textbbox((0, 0), text, font=font)
    draw.text((w - (box[2] - box[0]) - 24, h - (box[3] - box[1]) - 28), text, font=font, fill=(255, 255, 255, 150))
    r = min(w, h) // 10
    cx, cy = w // 2, h // 2
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(255, 255, 255, 110))
    draw.polygon([(cx - r * 0.35, cy - r * 0.5), (cx - r * 0.35, cy + r * 0.5), (cx + r * 0.55, cy)], fill=(255, 255, 255, 220))
    return layer


def holes(image):
    # 笔刷挖洞：几笔粗线，模拟手动圈掉路人、杂物
    w, h = image.size
    layer = Image.new('RGBA', image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    for _ in range(rng.randint(3, 5)):
        points = [(rng.randint(0, w), rng.randint(0, h))]
        for _ in range(rng.randint(2, 4)):
            x, y = points[-1]
            points.append((min(max(x + rng.randint(-160, 160), 0), w), min(max(y + rng.randint(-160, 160), 0), h)))
        draw.line(points, fill=(255, 255, 255, 255), width=rng.randint(24, 48), joint='curve')
    return layer


kinds = {'subtitle': subtitle, 'watermark': watermark, 'holes': holes}
cases = []
for file in sorted(src.rglob('*.jpg')):
    clean = Image.open(file).convert('RGB')
    clean.thumbnail((1024, 1024))
    for kind, build in kinds.items():
        layer = build(clean)
        folder = out / f'{kind}/{file.stem}'
        folder.mkdir(parents=True, exist_ok=True)
        clean.save(folder / 'clean.png')
        Image.alpha_composite(clean.convert('RGBA'), layer).convert('RGB').save(folder / 'input.png')
        # 遮罩：叠加层有像素的地方外扩几像素，挖洞直接用笔刷形状
        alpha = layer.split()[3].point(lambda v: 255 if v > 0 else 0)
        mask = alpha if kind == 'holes' else alpha.filter(ImageFilter.MaxFilter(9))
        mask.save(folder / 'mask.png')
        cases.append({'kind': kind, 'name': file.stem, 'dir': rel(folder)})

(out / 'cases.json').write_text(json.dumps(cases, ensure_ascii=False, indent=1) + '\n')
print(len(cases), '个用例')
