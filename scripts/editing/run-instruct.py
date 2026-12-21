"""指令改图批量跑：按 samples/instruct/cases.json 逐条跑，已有输出的跳过（可断点续跑）

用法：pnpm editing:instruct [模型...] [--limit N]，默认只跑 flux3-klein；--limit 只跑前几条，先冒烟看内存
Qwen 太慢，只跑 cases 里标了 qwen 的几条；扩图 LoRA 只跑扩图组
防卡机：每步算完停 0.4 秒把 GPU 让给界面（GPU 占满时界面会一顿一顿）；加载模型前、每张图前都看可用内存，不够就等；还是会有点卡，批量放在人不用电脑时跑
输出：results/instruct/{模型}/{id}.png，耗时记在同目录 timing.json；打分见 score-instruct.py
"""

import json
import sys
import time

import psutil
from PIL import Image

import edit_models
from common import repo, results, samples

cases = json.loads((samples / 'instruct/cases.json').read_text())
args = sys.argv[1:]
limit = int(args.pop(args.index('--limit') + 1)) if '--limit' in args else None
args = [a for a in args if a != '--limit']
names = args or ['flux3-klein']
headroom = 8  # GB，给系统和别的程序留的


def wait_memory(need):
    # 可用内存不够 need GB 就等，别把机器挤进 swap
    while (free := psutil.virtual_memory().available / 1024**3) < need:
        print(f'可用内存 {free:.0f}GB，要 {need}GB，等 30 秒', flush=True)
        time.sleep(30)


for name in names:
    picks = {'flux3-klein': lambda c: True, 'qwen-edit-2511': lambda c: c.get('qwen'), 'flux3-klein-outpaint': lambda c: c['group'] == 'expand'}
    todo = [c for c in cases if picks[name](c)]
    folder = results / 'instruct' / name
    folder.mkdir(parents=True, exist_ok=True)
    timing_path = folder / 'timing.json'
    timing = json.loads(timing_path.read_text()) if timing_path.exists() else {}
    todo = [c for c in todo if not (folder / f'{c["id"]}.png').exists()][:limit]
    print(name, '待跑', len(todo), flush=True)
    if not todo:
        continue

    wait_memory(edit_models.specs[name]['memory'] + headroom)
    model = edit_models.load(name)
    edit_models.throttle(model)
    for i, case in enumerate(todo):
        wait_memory(headroom)
        image = edit_models.fit(Image.open(repo / case['image']).convert('RGB'), name)
        input_path = folder / f'{case["id"]}.input.png'  # 缩放后的实际输入，打分时对齐用
        image.save(input_path)
        refs = []  # 多图参考：其余参考图也缩到模型尺寸
        for j, ref in enumerate(case.get('refs', [])):
            refs.append(folder / f'{case["id"]}.ref{j + 1}.png')
            edit_models.fit(Image.open(repo / ref).convert('RGB'), name).save(refs[-1])
        output, ms = edit_models.edit(model, name, [input_path, *refs], case['prompt'], image.size)
        output.save(folder / f'{case["id"]}.png')
        timing[case['id']] = ms
        timing_path.write_text(json.dumps(timing, indent=2))
        print(f'{i + 1}/{len(todo)}', case['id'], f'{ms / 1000:.0f}s', flush=True)
    del model
    edit_models.release()
