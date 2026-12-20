"""按 weights.json 补齐 GitHub 来源的权重并核对校验值；已有且校验对的跳过

用法：pnpm editing:weights
"""

import hashlib
import json
import urllib.request
from pathlib import Path

home = Path.home() / '.cache/ai-image/editing'
home.mkdir(parents=True, exist_ok=True)
manifest = json.loads((Path(__file__).parent / 'weights.json').read_text())

for item in manifest['weights']:
    path = home / item['file']
    if not path.exists():
        print('下载', item['name'], item['url'])
        urllib.request.urlretrieve(item['url'], path)
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    print('OK ' if digest == item['sha256'] else '校验不对', item['file'])
