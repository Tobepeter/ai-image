"""擦除补全对比：OpenCV 传统修补（基线）、LaMa、MAT，在合成的字幕 / 水印 / 挖洞用例上和原图比

用法：pnpm editing:erase
输出：任务目录 results/erase/{方法}/{类型}/{名字}.jpg；分数 data/reports/editing/erase.json
"""

import json

import cv2
import numpy as np
import torch
from PIL import Image

from common import Timer, average, full_ref, load_model, mask_tensor, rel, repo, results, samples, to_image, to_tensor, write_report

cases = json.loads((samples / 'erase/cases.json').read_text())


def masked_psnr(output, truth, mask):
    # 只在要补的区域算 PSNR，比整图更能拉开差距
    a = np.asarray(output, dtype=np.float32)
    b = np.asarray(truth, dtype=np.float32)
    m = np.asarray(mask) > 127
    mse = ((a - b) ** 2)[m].mean() if m.any() else 0
    return round(float(10 * np.log10(255**2 / max(mse, 1e-8))), 2)


def opencv(image, mask):
    array = cv2.cvtColor(np.asarray(image), cv2.COLOR_RGB2BGR)
    filled = cv2.inpaint(array, np.asarray(mask), 5, cv2.INPAINT_TELEA)
    return Image.fromarray(cv2.cvtColor(filled, cv2.COLOR_BGR2RGB))


def spandrel_method(file, size=None):
    model = load_model(file)

    def run(image, mask):
        w, h = image.size
        # MAT 只吃 512×512，缩放进去再放大回来；LaMa 任意尺寸，补齐到 8 的倍数
        work = (size, size) if size else ((w + 7) // 8 * 8, (h + 7) // 8 * 8)
        with torch.no_grad():
            out = model(to_tensor(image.resize(work)), mask_tensor(mask.resize(work)))
        return to_image(out).resize((w, h))

    return run


methods = {
    'opencv': opencv,
    'lama': spandrel_method('big-lama.pt'),
    'mat': spandrel_method('Places_512_FullData_G.pth', size=512),
}

report = {'methods': {}, 'cases': []}
rows_by_method = {name: [] for name in methods}
for case in cases:
    folder = repo / case['dir']
    clean = Image.open(folder / 'clean.png')
    image = Image.open(folder / 'input.png')
    mask = Image.open(folder / 'mask.png').convert('L')
    entry = {**case, 'outputs': {}}
    for name, run in methods.items():
        with Timer() as t:
            pred = run(image, mask)
        # 只替换遮罩区域，其余保持原样
        merged = Image.composite(pred, image, mask)
        path = results / f'erase/{name}/{case["kind"]}/{case["name"]}.jpg'
        path.parent.mkdir(parents=True, exist_ok=True)
        merged.save(path, quality=92)
        scores = {**full_ref(merged, clean), 'mpsnr': masked_psnr(merged, clean, mask), 'ms': t.ms}
        entry['outputs'][name] = {'image': rel(path), **scores}
        rows_by_method[name].append({**scores, 'kind': case['kind']})
    report['cases'].append(entry)
    print(case['kind'], case['name'], {k: v['lpips'] for k, v in entry['outputs'].items()}, flush=True)

for name, rows in rows_by_method.items():
    keys = ('psnr', 'ssim', 'lpips', 'mpsnr', 'ms')
    report['methods'][name] = {'all': average(rows, keys), **{kind: average([r for r in rows if r['kind'] == kind], keys) for kind in ('subtitle', 'watermark', 'holes')}}
write_report('erase', report)
