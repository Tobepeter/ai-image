"""图片编辑调试用的常驻进程：由 Vite 插件在第一次调用时拉起，stdin / stdout 一行一个 JSON 做 RPC，不占端口

请求：{"id": 1, "method": "run", "params": {...}}　回复：{"id": 1, "result": ...} 或 {"id": 1, "error": "..."}
模型用到才加载；同时最多留 3 个，满了卸掉最久没用的；单个模型闲置 10 分钟自动卸载
整个进程闲置多久退出由 Vite 插件管，进程一退内存全部释放
"""

import json
import subprocess
import sys
import threading
import time
from pathlib import Path

# stdout 只留给 RPC 回复，库打印的东西全部改到 stderr
rpc_out = sys.stdout
sys.stdout = sys.stderr

import numpy as np  # noqa: E402
import torch  # noqa: E402
from PIL import Image, ImageDraw  # noqa: E402

from common import load_model, mask_tensor, read_image, rel, repo, task, to_image, to_tensor  # noqa: E402

out_dir = task / 'playground'
out_dir.mkdir(parents=True, exist_ok=True)
max_models = 3
idle_seconds = 600

# 能调的动作和模型，和看板共用
catalog = json.loads((Path(__file__).parent / 'playground.json').read_text())['actions']

spandrel_files = {
    'lama': 'big-lama.pt',
    'mat': 'Places_512_FullData_G.pth',
    'realesrgan': 'RealESRGAN_x4plus.pth',
    'swinir': '001_classicalSR_DF2K_s64w8_SwinIR-M_x4.pth',
    'swinir-gan': '003_realSR_BSRGAN_DFO_s64w8_SwinIR-M_x4_GAN.pth',
    'codeformer': 'codeformer.pth',
    'gfpgan': 'GFPGANv1.4.pth',
    'restoreformer': 'RestoreFormer.pth',
    'ddcolor': 'piddnad/DDColor-models:ddcolor_modelscope.pth',
    'ddcolor-tiny': 'piddnad/DDColor-models:ddcolor_paper_tiny.pth',
}

loaded = {}  # 模型名 -> {'model', 'last', 'load_ms'}
lock = threading.Lock()


def get_model(name):
    # 用到才加载；超过上限先卸最久没用的
    with lock:
        if name in loaded:
            loaded[name]['last'] = time.time()
            return loaded[name]['model'], 0
        while len(loaded) >= max_models:
            unload(min(loaded, key=lambda k: loaded[k]['last']))
        start = time.time()
        if name in spandrel_files:
            model = load_model(spandrel_files[name])
        else:
            from rembg import new_session

            model = new_session(name)
        ms = round((time.time() - start) * 1000)
        loaded[name] = {'model': model, 'last': time.time(), 'load_ms': ms}
        return model, ms


def unload(name):
    loaded.pop(name, None)
    if torch.backends.mps.is_available():
        torch.mps.empty_cache()


def janitor():
    # 单个模型闲置太久就卸掉
    while True:
        time.sleep(30)
        with lock:
            for name in [k for k, v in loaded.items() if time.time() - v['last'] > idle_seconds]:
                unload(name)
                print('闲置卸载', name, flush=True)


def pad8(image):
    w, h = image.size
    return ((w + 7) // 8 * 8, (h + 7) // 8 * 8)


def text_boxes(path):
    out = subprocess.run(['swift', str(repo / 'scripts/editing/text-boxes.swift'), str(path)], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)[str(path)]


def run_detext(image, model, work):
    path = work.with_suffix('.input.png')
    image.save(path)
    found = text_boxes(path)
    mask = Image.new('L', image.size, 0)
    draw = ImageDraw.Draw(mask)
    for x, y, bw, bh in found['boxes']:
        pad = max(4, bh // 4)
        draw.rectangle((x - pad, y - pad, x + bw + pad, y + bh + pad), fill=255)
    size = pad8(image)
    with torch.no_grad():
        pred = to_image(model(to_tensor(image.resize(size)), mask_tensor(mask.resize(size)))).resize(image.size)
    return Image.composite(pred, image, mask), {'chars': found['chars'], 'boxes': len(found['boxes'])}


def run_erase(image, mask, name, model):
    # 模型在小图上补，只把涂过的地方贴回原图，其余保持原来的清晰度；MAT 只吃 512 见方
    small = image.copy()
    small.thumbnail((1024, 1024))
    size = (512, 512) if name == 'mat' else pad8(small)
    with torch.no_grad():
        pred = to_image(model(to_tensor(image.resize(size)), mask_tensor(mask.resize(size))))
    hard = mask.resize(image.size).point(lambda v: 255 if v > 127 else 0)
    return Image.composite(pred.resize(image.size, Image.Resampling.LANCZOS), image, hard)


def run_cutout(image, name, model, work):
    if name == 'apple-vision':
        path = work.with_suffix('.input.png')
        image.save(path)
        folder = out_dir / 'apple-vision'  # 蒙版按输入文件名输出，放子目录免得盖掉输入
        subprocess.run(['swift', str(repo / 'scripts/editing/foreground-mask.swift'), str(folder), str(path)], capture_output=True, text=True, check=True)
        mask = Image.open(folder / f'{path.stem}.png').convert('L')
    else:
        from rembg import remove

        mask = remove(image, session=model, only_mask=True)
    # 抠出来的主体放在透明底上
    cut = image.convert('RGBA')
    cut.putalpha(mask.resize(image.size))
    return cut, {}


def run_tensor(image, model):
    x = to_tensor(image)
    h, w = x.shape[2:]
    x = torch.nn.functional.pad(x, (0, (16 - w % 16) % 16, 0, (16 - h % 16) % 16), mode='reflect')
    with torch.no_grad():
        y = model(x)
    scale = y.shape[2] // x.shape[2]
    return to_image(y[:, :, : h * scale, : w * scale])


def run(params):
    action, name = params['action'], params['model']
    if name not in catalog[action]['models']:
        raise ValueError(f'{action} 没有模型 {name}')
    image = read_image(params['image'])
    image.thumbnail((catalog[action]['input'],) * 2)
    work = out_dir / f'{time.strftime("%H%M%S")}-{action}-{name}'

    model, load_ms = (None, 0) if name == 'apple-vision' else get_model(name)
    start = time.time()
    extra = {}
    if action == 'erase':
        output = run_erase(image, read_image(params['mask']).convert('L'), name, model)
    elif action == 'detext':
        output, extra = run_detext(image, model, work)
    elif action == 'cutout':
        output, extra = run_cutout(image, name, model, work)
    elif action == 'face':
        with torch.no_grad():
            output = to_image(model(to_tensor(image.resize((512, 512)))))
    elif action == 'colorize':
        with torch.no_grad():
            output = to_image(model(to_tensor(image)[:, :1]))
    else:
        output = run_tensor(image, model)
    ms = round((time.time() - start) * 1000)

    input_path, output_path = work.with_suffix('.in.png'), work.with_suffix('.out.png')
    image.save(input_path)
    output.save(output_path)
    return {
        'input': {'src': rel(input_path), 'width': image.width, 'height': image.height},
        'output': {'src': rel(output_path), 'width': output.width, 'height': output.height},
        'ms': ms,
        'load_ms': load_ms,
        **extra,
    }


methods = {'run': run}

threading.Thread(target=janitor, daemon=True).start()
print('worker ready', flush=True)
for line in sys.stdin:
    request = json.loads(line)
    try:
        reply = {'id': request['id'], 'result': methods[request['method']](request.get('params') or {})}
    except Exception as error:  # 调试用，把错误原样带回页面
        reply = {'id': request['id'], 'error': f'{type(error).__name__}: {error}'}
    rpc_out.write(json.dumps(reply, ensure_ascii=False) + '\n')
    rpc_out.flush()
