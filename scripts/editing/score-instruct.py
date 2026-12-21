"""指令改图打分：读 run-instruct.py 的输出，写 data/reports/editing/instruct.json

- 有答案的（删除、修脸、上色）：和小模型同一套分数，输出先缩回答案尺寸
- 都算“改动面积”：和输入比，明显变了的像素占比；删除再单看遮罩外、扩图单看原图区域，抓“顺手多改”
- 改得对不对没有答案，靠人眼，判断写在 src/data/editing-instruct.ts

用法：pnpm editing:instruct-score
"""

import json

import numpy as np
from PIL import Image, ImageFilter

from common import average, colorfulness, face_embed, full_ref, masked_psnr, no_ref, rel, repo, results, samples, write_report
from edit_models import specs

cases = json.loads((samples / 'instruct/cases.json').read_text())


def changed(a, b, region=None):
    # 两张图缩到长边 256 稍微模糊后比，任一通道差超过 0.1 算变了；region 是只看的区域（布尔数组）
    size = (256, round(256 * a.height / a.width)) if a.width >= a.height else (round(256 * a.width / a.height), 256)
    x, y = (np.asarray(im.convert('RGB').resize(size).filter(ImageFilter.GaussianBlur(1)), dtype=np.float32) / 255 for im in (a, b))
    diff = np.abs(x - y).max(axis=2) > 0.1
    if region is not None:
        region = np.asarray(Image.fromarray(region).resize(size)) > 0
        diff = diff[region]
    return round(float(diff.mean()), 4) if diff.size else 0


report = {'models': {k: v['name'] for k, v in specs.items()}, 'cases': []}
for case in cases:
    entry = {k: case[k] for k in ('id', 'group', 'task', 'prompt', 'image', 'refs', 'truth', 'source') if case.get(k)}
    entry['outputs'] = {}
    truth = Image.open(repo / case['truth']).convert('RGB') if case.get('truth') else None
    for name in specs:
        folder = results / 'instruct' / name
        path = folder / f'{case["id"]}.png'
        if not path.exists():
            continue
        out = Image.open(path).convert('RGB')
        source = Image.open(folder / f'{case["id"]}.input.png').convert('RGB')
        scores = {'image': rel(path), 'ms': json.loads((folder / 'timing.json').read_text())[case['id']], 'changed': changed(out, source)}

        if case.get('mask'):
            # 遮罩外：遮罩向外放宽一圈，边缘过渡不算多改
            mask = Image.open(repo / case['mask']).convert('L').resize(source.size).filter(ImageFilter.MaxFilter(15))
            scores['outside'] = changed(out, source, np.asarray(mask) < 128)
        if case.get('keep'):
            l, t, r, b = case['keep']
            region = np.zeros((source.height, source.width), bool)
            region[round(t * source.height) : round(b * source.height), round(l * source.width) : round(r * source.width)] = True
            scores['outside'] = changed(out, source, region)

        if truth:
            resized = out.resize(truth.size, Image.LANCZOS)
            scores |= full_ref(resized, truth)
            if case['group'] == 'remove':
                scores['mpsnr'] = masked_psnr(resized, truth, Image.open(repo / case['mask']).convert('L'))
            if case['group'] == 'face':
                scores['identity'] = round(float(face_embed(resized) @ face_embed(truth)), 4)
            if case['group'] == 'colorize':
                scores['colorfulness'] = colorfulness(resized)
        if case['group'] == 'face':
            scores |= no_ref(out.resize((512, 512), Image.LANCZOS))
        entry['outputs'][name] = scores
    report['cases'].append(entry)
    print(case['id'], {k: {m: v for m, v in o.items() if m in ('changed', 'outside', 'lpips', 'identity')} for k, o in entry['outputs'].items()}, flush=True)

# 每组每个模型的平均
keys = ('ms', 'changed', 'outside', 'lpips', 'mpsnr', 'ssim', 'identity', 'musiq', 'colorfulness')
report['groups'] = {}
for group in dict.fromkeys(c['group'] for c in cases):
    rows = [c for c in report['cases'] if c['group'] == group]
    report['groups'][group] = {name: average([c['outputs'][name] for c in rows if name in c['outputs']], keys) for name in specs if any(name in c['outputs'] for c in rows)}
write_report('instruct', report)
