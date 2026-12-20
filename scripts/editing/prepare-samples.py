"""图片编辑测试物料抽样：从任务目录下载好的数据集里按固定种子抽一小批，整理成统一目录

用法：pnpm editing:samples
源：.temp/tasks/ai-image/files/editing/source/（见同级 README.md）
出：.temp/tasks/ai-image/files/editing/samples/{cutout,upscale,face}/ 和 manifest.json
人脸、DIS5K 许可受限，只放任务目录，不入库
"""

import io
import json
import random
import tarfile
import zipfile
from pathlib import Path

root = Path('.temp/tasks/ai-image/files/editing')
src = root / 'source'
out = root / 'samples'
rng = random.Random(42)
manifest = {}


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return str(path.relative_to(out))


def cutout(count=30):
    # DIS5K TE1：每行一张原图 + 人工蒙版
    import pyarrow.parquet as pq

    table = pq.read_table(next((src / 'dis5k/data').glob('DIS_TE1-*.parquet'))).to_pylist()
    rows = []
    for row in rng.sample(table, count):
        name = Path(row['image_name']).stem
        image = save(out / f'cutout/{name}.jpg', row['image']['bytes'])
        mask = save(out / f'cutout/{name}.mask.png', row['label']['bytes'])
        rows.append({'image': image, 'mask': mask})
    manifest['cutout'] = {'source': 'DIS5K DIS_TE1', 'license': '非商用研究，禁止再分发', 'items': rows}


def upscale(urban=10):
    # Set14 全部 + Urban100 抽样，都是高清原图，测的时候再缩小 4 倍
    rows = []
    for name, pick in [('Set14_HR', None), ('Urban100_HR', urban)]:
        with tarfile.open(src / f'sr/data/{name}.tar.gz') as tar:
            members = sorted((m for m in tar.getmembers() if m.isfile() and m.name.lower().endswith('.png')), key=lambda m: m.name)
            for member in rng.sample(members, pick) if pick else members:
                rows.append({'image': save(out / f'upscale/{name.split("_")[0]}-{Path(member.name).name}', tar.extractfile(member).read())})
    manifest['upscale'] = {'source': 'Set14、Urban100（eugenesiow 的 HF 镜像）', 'license': 'Set14 学术用途；Urban100 CC BY 4.0', 'items': rows}


def faces(celeba=20, wider=10):
    from remotezip import RemoteZip

    rows = []
    with zipfile.ZipFile(src / 'faces/self_celeba_512_v2.zip') as lq:
        names = sorted(n for n in lq.namelist() if n.endswith('.png'))
        picks = rng.sample(names, celeba)
        # 高清原图包 1.2GB，只按需取对应的几张
        url = 'https://huggingface.co/datasets/LIAGM/DAEFR_test_datasets/resolve/main/celeba_512_validation.zip'
        with RemoteZip(url) as hq:
            hq_names = {Path(n).name: n for n in hq.namelist() if n.endswith('.png')}
            for name in picks:
                file = Path(name).name
                rows.append({
                    'image': save(out / f'face/celeba-{file}', lq.read(name)),
                    'truth': save(out / f'face/celeba-{Path(file).stem}.truth.png', hq.read(hq_names[file])),
                })
    with zipfile.ZipFile(src / 'faces/Wider-Test.zip') as zf:
        names = sorted(n for n in zf.namelist() if n.lower().endswith(('.png', '.jpg')))
        for name in rng.sample(names, wider):
            rows.append({'image': save(out / f'face/wider-{Path(name).name}', zf.read(name))})
    manifest['face'] = {'source': 'DAEFR 测试集：CelebA-Test（人为降质 + 原图）、WIDER-Test（真实低清）', 'license': 'CelebA 非商用研究；含真人，只放任务目录', 'items': rows}


cutout()
upscale()
faces()
(out / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
print({key: len(value['items']) for key, value in manifest.items()})
