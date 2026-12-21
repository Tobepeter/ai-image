"""指令改图的测试物料：从公开评测集按类各抽几条，加上小模型已有的用例，写 samples/instruct/cases.json

- GEdit-Bench（StepFun，MIT，中文指令）：stepfun-ai/GEdit-Bench
- GEditBench v2（23 类，英文指令）：GEditBench-v2/GEditBench-v2
- 两个数据集都很大（4GB / 12GB），只按行读需要的那几张图
- 删除、修脸、上色直接用小模型的用例，两边比同一张图
- 扩图、多图参考自己拼：公开图四周填灰、两张图合成

用法：pnpm editing:instruct-samples
"""

import io
import json

import pyarrow.parquet as pq
from huggingface_hub import HfFileSystem
from PIL import Image

from common import rel, repo, samples

out_dir = samples / 'instruct'
out_dir.mkdir(parents=True, exist_ok=True)
reports = repo / 'data/reports/editing'

# 组 -> 评测集里挑的条目（key 前缀，人工挑过：避开擦边、指令含糊的）
v1_picks = {
    'remove': ['ea887a20', '87528670'],
    'add': ['cbb6a144', 'a88fd018'],
    'look': ['f437c739', '46090cab', '6ffe2a7e', '06ec0c59'],
    'text': ['f4f263ee', '853bc02c'],
    'global': ['10082563', '84111b91', '5c01bd87'],
}
v2_picks = {
    'add': ['size_adjustment_000015', 'relation_change_000018'],
    'text': ['in_image_text_translation_000007', 'chart_editing_000009'],
    'global': ['camera_motion_000004', 'line2image_000020'],
    'combo': ['hybrid_000008', 'openset_000060', 'enhancement_000046', 'enhancement_000044'],
}

# 小模型用例的指令
erase_prompts = {
    'subtitle': '去掉画面底部的白色字幕，其他保持不变',
    'watermark': '去掉画面中间的播放按钮和右下角的水印文字，其他保持不变',
    'holes': '去掉画面上的白色涂抹笔画，补全被遮住的内容，其他保持不变',
}
erase_picks = {'subtitle': ['food-01', 'menu-02'], 'watermark': ['lake-02', 'tourists-01'], 'holes': ['night-02', 'sign-03']}
qwen_picks = {'erase-subtitle-food-01', 'erase-watermark-lake-02'}  # Qwen 太慢，只跑这两条做对照

fs = HfFileSystem()


def fetch(pattern, match):
    # 先只读文字列找到行，再只读那一行所在 row group 的图片列
    found = []
    for path in sorted(fs.glob(pattern)):
        f = pq.ParquetFile(fs.open(path))
        for g in range(f.num_row_groups):
            keys = f.read_row_group(g, columns=['key']).column('key').to_pylist()
            hits = [i for i, k in enumerate(keys) if match(k)]
            if hits:
                table = f.read_row_group(g)
                for i in hits:
                    found.append(table.slice(i, 1).to_pylist()[0])  # 同一个 key 可能有中英两行
    return found


cases = []

# 删除：小模型擦除集，有原图当答案
for kind, names in erase_picks.items():
    for name in names:
        folder = samples / 'erase' / kind / name
        cid = f'erase-{kind}-{name}'
        cases.append({'id': cid, 'group': 'remove', 'task': kind, 'image': rel(folder / 'input.png'), 'truth': rel(folder / 'clean.png'), 'mask': rel(folder / 'mask.png'), 'prompt': erase_prompts[kind], 'qwen': cid in qwen_picks})

# GEdit-Bench：只要中文指令
v1_keys = {k: g for g, ks in v1_picks.items() for k in ks}
rows = fetch('datasets/stepfun-ai/GEdit-Bench@~parquet/default/train/*.parquet', lambda k: k[:8] in v1_keys)
for row in rows:
    key = row['key']
    if row['instruction_language'] != 'cn':
        continue
    cid = f'gedit-{row["task_type"]}-{key[:8]}'
    path = out_dir / f'{cid}.png'
    if not path.exists():  # 批量跑时正在读，别重写
        Image.open(io.BytesIO(row['input_image']['bytes'])).convert('RGB').save(path)
    cases.append({'id': cid, 'group': v1_keys[key[:8]], 'task': row['task_type'], 'image': rel(path), 'prompt': row['instruction'], 'source': 'GEdit-Bench'})

# GEditBench v2：英文指令，原样用
v2_keys = {k: g for g, ks in v2_picks.items() for k in ks}
rows = fetch('datasets/GEditBench-v2/GEditBench-v2/data/*.parquet', lambda k: k in v2_keys)
for row in rows:
    key = row['key']
    cid = f'gedit2-{key}'
    path = out_dir / f'{cid}.png'
    if not path.exists():  # 批量跑时正在读，别重写
        Image.open(io.BytesIO(row['source_image']['bytes'])).convert('RGB').save(path)
    cases.append({'id': cid, 'group': v2_keys[key], 'task': row['task'], 'image': rel(path), 'prompt': row['instruction'], 'source': 'GEditBench v2'})

# 修脸、上色：和看板里小模型展示的是同一批
face = json.loads((reports / 'face.json').read_text())['cases']
for c in face[:3] + face[20:22]:
    cases.append({'id': f'face-{c["name"]}', 'group': 'face', 'task': 'face', 'image': c['input'], 'truth': c.get('truth'), 'prompt': '修复这张模糊的人脸照片，让五官清晰，人物长相和表情保持不变'})
colorize = {c['name']: c for c in json.loads((reports / 'colorize.json').read_text())['cases']}
for name in ['food-02', 'lake-02', 'night-02', 'old-town-01']:
    c = colorize[name]
    cases.append({'id': f'colorize-{name}', 'group': 'colorize', 'task': 'colorize', 'image': c['input'], 'truth': c['truth'], 'prompt': '给这张黑白照片上色，颜色自然真实，画面其他保持不变'})

# 扩图：四周填 #808080 灰（扩图 LoRA 训练时的约定），keep 记原图所在区域，打分看它动没动
outpaint = 'Outpaint the image: replace the solid gray areas with a seamless continuation of the scene, keeping the existing picture unchanged. Scene: '
expand_picks = [
    ('lake-wide', samples / 'erase/watermark/lake-02/clean.png', (1, 1), 'a lakeside promenade under a clear blue sky, people walking and bicycles parked by the railing, mountains across the water'),
    ('buddha-tall', out_dir / 'gedit2-size_adjustment_000015.png', (16, 9), 'a giant bronze seated Buddha statue in a temple courtyard, tourists at its base, autumn trees and a blue sky'),
]
for name, source, ratio, scene in expand_picks:
    image = Image.open(source).convert('RGB')
    w, h = image.size
    canvas_w, canvas_h = max(w, round(h * ratio[0] / ratio[1])), max(h, round(w * ratio[1] / ratio[0]))
    left, top = (canvas_w - w) // 2, (canvas_h - h) // 2
    canvas = Image.new('RGB', (canvas_w, canvas_h), (128, 128, 128))
    canvas.paste(image, (left, top))
    path = out_dir / f'expand-{name}.png'
    canvas.save(path)
    keep = [round(v, 4) for v in (left / canvas_w, top / canvas_h, (left + w) / canvas_w, (top + h) / canvas_h)]
    cases.append({'id': f'expand-{name}', 'group': 'expand', 'task': 'outpaint', 'image': rel(path), 'keep': keep, 'prompt': outpaint + scene})

# 多图参考：第一张是底图，其余是要搬进来的东西
by_id = {c['id']: c for c in cases}
reference_picks = [
    ('cat-sofa', 'gedit-color_alter-f437c739', ['gedit-motion_change-06ec0c59'], '把图 2 里的橘猫放到图 1 的沙发上趴着，客厅其他保持不变'),
    ('logo-bus', 'gedit-subject-replace-a88fd018', ['gedit-text_change-853bc02c'], '把图 2 的披萨标志印在图 1 公交车的车身侧面，像车身广告一样贴合车身，其他保持不变'),
]
for name, base, refs, prompt in reference_picks:
    cases.append({'id': f'reference-{name}', 'group': 'reference', 'task': 'reference', 'image': by_id[base]['image'], 'refs': [by_id[r]['image'] for r in refs], 'prompt': prompt})

(out_dir / 'cases.json').write_text(json.dumps(cases, ensure_ascii=False, indent=2) + '\n')
print(len(cases), '条', {g: sum(c['group'] == g for c in cases) for g in dict.fromkeys(c['group'] for c in cases)})
