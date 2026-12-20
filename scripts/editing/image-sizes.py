"""收集各编辑报告里引用的图片真实宽高，给看板预览用（不给真实宽高，PhotoSwipe 会把图拉扁）

用法：pnpm editing:sizes（每次重跑实验后跑一次）
输出：data/reports/editing/sizes.json，键是相对工程根目录的路径
"""

import json
import re

from PIL import Image

from common import reports, repo

paths = set()
for report in reports.glob('*.json'):
    if report.name == 'sizes.json':
        continue
    paths |= set(re.findall(r'"(\.temp/[^"]+\.(?:png|jpg))"', report.read_text()))
    # 擦除用例只存了目录，补上目录下的图
    for folder in re.findall(r'"dir": "([^"]+)"', report.read_text()):
        paths |= {f'{folder}/{name}' for name in ('input.png', 'clean.png', 'mask.png')}

sizes = {}
for path in sorted(paths):
    file = repo / path
    if file.exists():
        with Image.open(file) as image:
            sizes[path] = list(image.size)
(reports / 'sizes.json').write_text(json.dumps(sizes, ensure_ascii=False) + '\n')
print(len(sizes), '张')
