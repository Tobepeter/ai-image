"""修脸对比：GFPGAN v1.4、CodeFormer、RestoreFormer，基线是不处理

CelebA 20 对：和高清原图比 PSNR / SSIM / LPIPS，再用人脸识别模型（AuraFace 的 glintr100）比“还像不像同一个人”
WIDER 10 张：没有原图，只算无参考画质分 MUSIQ
用法：pnpm editing:face
输出：任务目录 results/face/；分数 data/reports/editing/face.json
"""

import json
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch
from PIL import Image

from common import Timer, average, full_ref, load_model, no_ref, rel, results, samples, to_image, to_tensor, write_report

items = json.loads((samples / 'manifest.json').read_text())['face']['items']
work = results / 'face'
work.mkdir(parents=True, exist_ok=True)

face_id = ort.InferenceSession(str(next(Path.home().glob('.cache/huggingface/hub/models--fal--AuraFace-v1/snapshots/*/glintr100.onnx'))))


def embed(image):
    # 512 对齐人脸：取脸部中间区域缩到 112，近似识别模型要的裁剪；只用来比相对差异
    w, h = image.size
    face = image.convert('RGB').crop((int(w * 0.18), int(h * 0.22), int(w * 0.82), int(h * 0.86))).resize((112, 112))
    x = (np.asarray(face, dtype=np.float32) - 127.5) / 127.5
    v = face_id.run(None, {face_id.get_inputs()[0].name: x.transpose(2, 0, 1)[None]})[0][0]
    return v / np.linalg.norm(v)


def spandrel_method(file):
    model = load_model(file)

    def run(image):
        with torch.no_grad():
            out = model(to_tensor(image.resize((512, 512))))
        return to_image(out)

    return run


methods = {
    'none': lambda image: image.convert('RGB'),
    'gfpgan': spandrel_method('GFPGANv1.4.pth'),
    'codeformer': spandrel_method('codeformer.pth'),
    'restoreformer': spandrel_method('RestoreFormer.pth'),
}

report = {'methods': {}, 'cases': []}
for item in items:
    image = Image.open(samples / item['image']).convert('RGB')
    name = Path(item['image']).stem
    truth = Image.open(samples / item['truth']).convert('RGB') if 'truth' in item else None
    truth_vec = embed(truth) if truth else None
    entry = {'name': name, 'input': rel(samples / item['image']), 'truth': rel(samples / item['truth']) if truth else None, 'outputs': {}}
    for method, run in methods.items():
        with Timer() as t:
            out = run(image)
        path = work / method / f'{name}.png'
        path.parent.mkdir(parents=True, exist_ok=True)
        out.save(path)
        scores = {**no_ref(out), 'ms': t.ms}
        if truth:
            scores |= full_ref(out, truth)
            scores['identity'] = round(float(embed(out) @ truth_vec), 4)
        entry['outputs'][method] = {'image': rel(path), **scores}
    report['cases'].append(entry)
    print(name, {m: o.get('identity', o['musiq']) for m, o in entry['outputs'].items()}, flush=True)

for method in methods:
    celeba = [c['outputs'][method] for c in report['cases'] if c['truth']]
    wider = [c['outputs'][method] for c in report['cases'] if not c['truth']]
    report['methods'][method] = {
        'celeba': average(celeba, ('psnr', 'ssim', 'lpips', 'identity', 'musiq', 'ms')),
        'wider': average(wider, ('musiq', 'ms')),
    }
    print(method, report['methods'][method])
write_report('face', report)
