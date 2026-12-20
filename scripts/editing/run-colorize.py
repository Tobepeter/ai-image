"""上色对比：彩色原图转黑白再上色，和原图比；DDColor 两版（modelscope 大模型、paper tiny 小模型），基线是黑白图本身

做法：模型在 512 上预测颜色，亮度用原图的，再合回原尺寸，细节不丢（spandrel 按 DDColor 原版流程做）
上色有多种合理答案，分数只作参考，另算一个“鲜艳度”看是不是灰扑扑
用法：pnpm editing:colorize
输出：任务目录 results/colorize/；分数 data/reports/editing/colorize.json
"""

import json

import numpy as np
import torch
from PIL import Image

from common import Timer, average, full_ref, load_model, rel, repo, results, samples, to_image, to_tensor, write_report

cases = [c for c in json.loads((samples / 'erase/cases.json').read_text()) if c['kind'] == 'holes']
work = results / 'colorize'


def colorfulness(image):
    # Hasler–Süsstrunk 鲜艳度，越大越鲜艳
    a = np.asarray(image.convert('RGB'), dtype=np.float32)
    rg = a[..., 0] - a[..., 1]
    yb = (a[..., 0] + a[..., 1]) / 2 - a[..., 2]
    return round(float(np.hypot(rg.std(), yb.std()) + 0.3 * np.hypot(rg.mean(), yb.mean())), 2)


def ddcolor(file):
    model = load_model(file)

    def run(gray):
        # spandrel 的 DDColor 自带原版流程：缩到模型尺寸预测颜色，再和原图亮度合回原尺寸
        x = to_tensor(gray)[:, :1]
        with torch.no_grad():
            return to_image(model(x))

    return run


methods = {
    'gray': lambda gray: gray.convert('RGB'),
    'ddcolor': ddcolor('piddnad/DDColor-models:ddcolor_modelscope.pth'),
    'ddcolor-tiny': ddcolor('piddnad/DDColor-models:ddcolor_paper_tiny.pth'),
}

report = {'methods': {}, 'cases': []}
for case in cases:
    clean = Image.open(repo / case['dir'] / 'clean.png').convert('RGB')
    gray = clean.convert('L')
    folder = work / case['name']
    folder.mkdir(parents=True, exist_ok=True)
    gray.save(folder / 'input.png')
    entry = {'name': case['name'], 'input': rel(folder / 'input.png'), 'truth': rel(repo / case['dir'] / 'clean.png'), 'truth_colorfulness': colorfulness(clean), 'outputs': {}}
    for method, run in methods.items():
        with Timer() as t:
            out = run(gray)
        path = folder / f'{method}.jpg'
        out.save(path, quality=92)
        entry['outputs'][method] = {'image': rel(path), **full_ref(out, clean), 'colorfulness': colorfulness(out), 'ms': t.ms}
    report['cases'].append(entry)
    print(case['name'], {m: o['lpips'] for m, o in entry['outputs'].items()}, flush=True)

report['truth_colorfulness'] = round(float(np.mean([c['truth_colorfulness'] for c in report['cases']])), 2)
for method in methods:
    report['methods'][method] = average([c['outputs'][method] for c in report['cases']], ('psnr', 'ssim', 'lpips', 'colorfulness', 'ms'))
    print(method, report['methods'][method])
write_report('colorize', report)
