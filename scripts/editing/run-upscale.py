"""放大对比：原图缩小 4 倍再放大回去，和原图比；双三次插值（基线）、Real-ESRGAN、SwinIR 两版

用法：pnpm editing:upscale
SwinIR 经典版追求和原图像素一致（PSNR 高），GAN 版和 Real-ESRGAN 追求看着清晰（LPIPS 低、但会“编”细节）
输出：任务目录 results/upscale/；分数 data/reports/editing/upscale.json
"""

import json

import torch
import torch.nn.functional as F
from PIL import Image

from common import Timer, average, full_ref, load_model, no_ref, rel, results, samples, to_image, to_tensor, write_report

items = json.loads((samples / 'manifest.json').read_text())['upscale']['items']
work = results / 'upscale'
scale = 4


def bicubic(image):
    return image.resize((image.width * scale, image.height * scale), Image.BICUBIC)


def spandrel_method(file):
    model = load_model(file)

    def run(image):
        x = to_tensor(image)
        h, w = x.shape[2:]
        # 补齐到 16 的倍数（SwinIR 窗口要求），放大后再裁回
        x = F.pad(x, (0, (16 - w % 16) % 16, 0, (16 - h % 16) % 16), mode='reflect')
        with torch.no_grad():
            y = model(x)
        return to_image(y[:, :, : h * scale, : w * scale])

    return run


methods = {
    'bicubic': bicubic,
    'realesrgan': spandrel_method('RealESRGAN_x4plus.pth'),
    'swinir': spandrel_method('001_classicalSR_DF2K_s64w8_SwinIR-M_x4.pth'),
    'swinir-gan': spandrel_method('003_realSR_BSRGAN_DFO_s64w8_SwinIR-M_x4_GAN.pth'),
}

report = {'methods': {}, 'cases': []}
for item in items:
    hr = Image.open(samples / item['image']).convert('RGB')
    hr = hr.crop((0, 0, hr.width // scale * scale, hr.height // scale * scale))
    lr = hr.resize((hr.width // scale, hr.height // scale), Image.BICUBIC)
    name = item['image'].split('/')[-1].removesuffix('.png')
    folder = work / name
    folder.mkdir(parents=True, exist_ok=True)
    lr.save(folder / 'input.png')
    hr.save(folder / 'truth.png')
    entry = {'name': name, 'input': rel(folder / 'input.png'), 'truth': rel(folder / 'truth.png'), 'size': [hr.width, hr.height], 'outputs': {}}
    for method, run in methods.items():
        with Timer() as t:
            out = run(lr)
        path = folder / f'{method}.png'
        out.save(path)
        entry['outputs'][method] = {'image': rel(path), **full_ref(out, hr), **no_ref(out), 'ms': t.ms}
    report['cases'].append(entry)
    print(name, {m: o['lpips'] for m, o in entry['outputs'].items()}, flush=True)

for method in methods:
    report['methods'][method] = average([c['outputs'][method] for c in report['cases']], ('psnr', 'ssim', 'lpips', 'musiq', 'ms'))
    print(method, report['methods'][method])
write_report('upscale', report)
