"""图片编辑实验的公共部分：路径、加载 spandrel 模型、图片张量互转、打分

打分：
- 有原图：PSNR / SSIM（越高越好）、LPIPS（越低越好，用神经网络比两张图的感知差异，最接近人眼）
- 抠图：和人工蒙版比 IoU（重合度）、MAE（平均像素误差）、F 值
- 无原图：MUSIQ（无参考画质分，越高越好）
"""

import base64
import io
import json
import time
from functools import cache
from pathlib import Path

import numpy as np
import torch
from PIL import Image

repo = Path(__file__).resolve().parents[2]
task = repo / '.temp/tasks/ai-image/files/editing'
samples = task / 'samples'
results = task / 'results'  # 各模型输出图，只放任务目录
reports = repo / 'data/reports/editing'  # 分数 JSON，入库
# 权重存放：有官方 HF 仓库的走 HF 缓存（load_model 传 'org/repo:文件名'）；
# 官方只发在 GitHub 发布页的放这里，来源和校验值见 weights.json，缺了用 fetch-weights.py 补
weights = Path.home() / '.cache/ai-image/editing'
device = 'mps' if torch.backends.mps.is_available() else 'cpu'


def weight_path(name):
    if ':' not in name:
        return weights / name
    from huggingface_hub import hf_hub_download

    repo_id, file = name.split(':')
    return Path(hf_hub_download(repo_id, file))


def load_model(name):
    import spandrel
    import spandrel_extra_arches

    spandrel_extra_arches.install(ignore_duplicates=True)  # 多次加载模型时只注册一次
    model = spandrel.ModelLoader().load_from_file(weight_path(name))
    return model.to(device).eval()


def to_tensor(image):
    array = np.asarray(image.convert('RGB'), dtype=np.float32) / 255
    return torch.from_numpy(array).permute(2, 0, 1)[None].to(device)


def to_image(tensor):
    array = tensor[0].clamp(0, 1).permute(1, 2, 0).float().cpu().numpy()
    return Image.fromarray((array * 255).round().astype(np.uint8))


def mask_tensor(mask):
    array = (np.asarray(mask.convert('L')) > 127).astype(np.float32)
    return torch.from_numpy(array)[None, None].to(device)


@cache
def metric(name):
    import pyiqa

    return pyiqa.create_metric(name, device=torch.device('cpu'))


def full_ref(output, truth):
    # 有原图时的三项分数，统一在 CPU 上算
    a = torch.from_numpy(np.asarray(output.convert('RGB'), dtype=np.float32) / 255).permute(2, 0, 1)[None]
    b = torch.from_numpy(np.asarray(truth.convert('RGB').resize(output.size), dtype=np.float32) / 255).permute(2, 0, 1)[None]
    return {name: round(float(metric(name)(a, b)), 4) for name in ('psnr', 'ssim', 'lpips')}


def no_ref(output):
    a = torch.from_numpy(np.asarray(output.convert('RGB'), dtype=np.float32) / 255).permute(2, 0, 1)[None]
    return {'musiq': round(float(metric('musiq')(a)), 2)}


def mask_scores(pred, truth):
    p = np.asarray(pred.convert('L').resize(truth.size), dtype=np.float32) / 255
    t = (np.asarray(truth.convert('L'), dtype=np.float32) / 255) > 0.5
    pb = p > 0.5
    inter, union = (pb & t).sum(), (pb | t).sum()
    precision = inter / max(pb.sum(), 1)
    recall = inter / max(t.sum(), 1)
    f = 1.3 * precision * recall / max(0.3 * precision + recall, 1e-8)  # 分割领域常用的 β²=0.3 加权 F 值
    return {'iou': round(float(inter / max(union, 1)), 4), 'mae': round(float(np.abs(p - t).mean()), 4), 'f': round(float(f), 4)}


class Timer:
    def __enter__(self):
        if device == 'mps':
            torch.mps.synchronize()
        self.start = time.time()
        return self

    def __exit__(self, *_):
        if device == 'mps':
            torch.mps.synchronize()
        self.ms = round((time.time() - self.start) * 1000)


def average(rows, keys):
    return {key: round(float(np.mean([row[key] for row in rows if key in row])), 4) for key in keys if any(key in row for row in rows)}


def write_report(name, data):
    reports.mkdir(parents=True, exist_ok=True)
    path = reports / f'{name}.json'
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n')
    print(f'写入 {path.relative_to(repo)}')


def rel(path):
    # 看板用的路径：相对工程根目录
    return str(Path(path).resolve().relative_to(repo))


def read_image(source):
    # 样本用工程内相对路径，上传的图是 data URL
    if source.startswith('data:'):
        return Image.open(io.BytesIO(base64.b64decode(source.split(',', 1)[1]))).convert('RGB')
    return Image.open(repo / source).convert('RGB')
