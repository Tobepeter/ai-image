"""真实图去字：Apple Vision 找字 → 文字框外扩成遮罩 → LaMa 补全 → 再跑一遍 Apple Vision，看还能读出几个字

用法：pnpm editing:detext
输入：Commons 样本里识别出 10 个字以上的图（菜单、车票、导览图、路牌等），缩到长边 1024
输出：任务目录 results/detext/；分数 data/reports/editing/detext.json
没有原图可比，主要看“剩余字数”和人眼
"""

import json
import subprocess

import torch
from PIL import Image, ImageDraw

from common import Timer, load_model, mask_tensor, rel, repo, results, to_image, to_tensor, write_report

apple = json.loads((repo / 'data/reports/vision/apple-vision-samples.json').read_text())
picks = [item['file'] for item in apple['images'] if item['text']['chars'] >= 10]
work = results / 'detext'
work.mkdir(parents=True, exist_ok=True)


def boxes_of(paths):
    out = subprocess.run(['swift', str(repo / 'scripts/editing/text-boxes.swift'), *map(str, paths)], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


# 缩图存一份作为输入
inputs = []
for file in picks:
    image = Image.open(repo / 'data/input/samples/vision' / file).convert('RGB')
    image.thumbnail((1024, 1024))
    path = work / f'{file.replace("/", "-").removesuffix(".jpg")}.input.png'
    image.save(path)
    inputs.append(path)

before = boxes_of(inputs)
model = load_model('big-lama.pt')
rows, outputs = [], []
for path in inputs:
    image = Image.open(path)
    w, h = image.size
    mask = Image.new('L', image.size, 0)
    draw = ImageDraw.Draw(mask)
    for x, y, bw, bh in before[str(path)]['boxes']:
        pad = max(4, bh // 4)  # 框外扩一点，盖住描边和阴影
        draw.rectangle((x - pad, y - pad, x + bw + pad, y + bh + pad), fill=255)
    size = ((w + 7) // 8 * 8, (h + 7) // 8 * 8)
    with Timer() as t, torch.no_grad():
        pred = to_image(model(to_tensor(image.resize(size)), mask_tensor(mask.resize(size)))).resize((w, h))
    merged = Image.composite(pred, image, mask)
    out = path.with_name(path.name.replace('.input.png', '.lama.jpg'))
    merged.save(out, quality=92)
    mask.save(path.with_name(path.name.replace('.input.png', '.mask.png')))
    outputs.append(out)
    rows.append({'input': rel(path), 'output': rel(out), 'mask': rel(path.with_name(path.name.replace('.input.png', '.mask.png'))), 'before': before[str(path)]['chars'], 'boxes': len(before[str(path)]['boxes']), 'ms': t.ms})

after = boxes_of(outputs)
for row, out in zip(rows, outputs):
    row['after'] = after[str(out)]['chars']
    print(row['input'].split('/')[-1], row['before'], '→', row['after'], flush=True)

total_before = sum(r['before'] for r in rows)
total_after = sum(r['after'] for r in rows)
write_report('detext', {'method': 'Apple Vision 找字 + LaMa', 'before': total_before, 'after': total_after, 'removed': round(1 - total_after / max(total_before, 1), 3), 'cases': rows})
