"""抠图对比：rembg 里的几代模型 + Apple Vision 前景蒙版，在 DIS5K 抽样上和人工蒙版比

用法：pnpm editing:cutout
DIS5K 原图很大（五千像素级），统一缩到长边 1024，人工蒙版同样缩放后再比
输出：任务目录 results/cutout/{方法}/；分数 data/reports/editing/cutout.json
"""

import json
import re
import subprocess
import time

from PIL import Image

from common import average, mask_scores, rel, repo, results, samples, write_report

manifest = json.loads((samples / 'manifest.json').read_text())['cutout']['items']
work = results / 'cutout'

# rembg 里的模型：u2net 是 5 月用过的老一代；birefnet-dis 用 DIS5K 训练过，这里不比
rembg_models = ['u2net', 'isnet-general-use', 'birefnet-general-lite', 'birefnet-general', 'ben3']

# 统一缩图
inputs = []
for item in manifest:
    # DIS5K 文件名带空格和 #，看板链接里 # 会被当成锚点，统一换成短横线
    name = re.sub(r'[#\s]+', '-', item['image'].split('/')[-1].removesuffix('.jpg'))
    image = Image.open(samples / item['image']).convert('RGB')
    image.thumbnail((1024, 1024))
    truth = Image.open(samples / item['mask']).convert('L').resize(image.size)
    folder = work / 'input'
    folder.mkdir(parents=True, exist_ok=True)
    image.save(folder / f'{name}.jpg', quality=92)
    truth.save(folder / f'{name}.truth.png')
    inputs.append({'name': name, 'image': folder / f'{name}.jpg', 'truth': folder / f'{name}.truth.png'})

outputs = {}  # 方法 -> 名字 -> (蒙版路径, 毫秒)

# Apple Vision：一次进程跑完
apple_dir = work / 'apple-vision'
out = subprocess.run(['swift', str(repo / 'scripts/editing/foreground-mask.swift'), str(apple_dir), *[str(i['image']) for i in inputs]], capture_output=True, text=True, check=True)
timing = json.loads(out.stdout.strip().splitlines()[-1])
outputs['apple-vision'] = {i['name']: (apple_dir / f'{i["name"]}.png', timing[i['name']]) for i in inputs}

from rembg import new_session, remove

for model in rembg_models:
    session = new_session(model)
    folder = work / model
    folder.mkdir(parents=True, exist_ok=True)
    remove(Image.open(inputs[0]['image']), session=session, only_mask=True)  # 预热，不计时
    outputs[model] = {}
    for item in inputs:
        start = time.time()
        mask = remove(Image.open(item['image']), session=session, only_mask=True)
        ms = round((time.time() - start) * 1000)
        path = folder / f'{item["name"]}.png'
        mask.save(path)
        outputs[model][item['name']] = (path, ms)
    print(model, 'done', flush=True)

report = {'methods': {}, 'cases': []}
for item in inputs:
    truth = Image.open(item['truth'])
    entry = {'name': item['name'], 'image': rel(item['image']), 'truth': rel(item['truth']), 'outputs': {}}
    for method, table in outputs.items():
        path, ms = table[item['name']]
        entry['outputs'][method] = {'mask': rel(path), **mask_scores(Image.open(path), truth), 'ms': ms}
    report['cases'].append(entry)
for method in outputs:
    report['methods'][method] = average([c['outputs'][method] for c in report['cases']], ('iou', 'mae', 'f', 'ms'))
    print(method, report['methods'][method])
write_report('cutout', report)
