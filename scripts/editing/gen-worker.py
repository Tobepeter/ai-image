"""指令改图调试用的常驻进程：mflux 要 torch 2.13 以上，和 worker.py 的 torch 2.8 装不到一起，单独一个进程

协议和 worker.py 一样：stdin / stdout 一行一个 JSON
大模型一次只留一个，换模型先卸掉旧的；闲置 10 分钟自动卸载
"""

import gc
import json
import sys
import threading
import time
from pathlib import Path

# stdout 只留给 RPC 回复，库打印的东西全部改到 stderr
rpc_out = sys.stdout
sys.stdout = sys.stderr

import mlx.core as mx  # noqa: E402
from mflux.models.common.config import ModelConfig  # noqa: E402
from mflux.models.flux3.variants import Flux3KleinEdit  # noqa: E402
from mflux.models.qwen.variants.edit.qwen_image_edit import QwenImageEdit  # noqa: E402

from common import read_image, rel, task  # noqa: E402

out_dir = task / 'playground'
out_dir.mkdir(parents=True, exist_ok=True)
idle_seconds = 600
catalog = json.loads((Path(__file__).parent / 'playground.json').read_text())['actions']

# 模型：mflux-community 预量化版，权重在 HF 缓存；steps 用 mflux 默认
models = {
    'qwen-edit-2511': {'steps': 20, 'load': lambda: QwenImageEdit(model_path='mflux-community/qwen-image-edit-2511-mflux-q6', model_config=ModelConfig.qwen_image_edit_2511())},
    'flux3-klein': {'steps': 16, 'load': lambda: Flux3KleinEdit(model_path='mflux-community/flux-3-image-klein-mflux-q8', model_config=ModelConfig.flux3_image_klein())},
}
loaded = {}  # 模型名 -> {'model', 'last', 'load_ms'}
lock = threading.Lock()


def get_model(name):
    with lock:
        if name in loaded:
            loaded[name]['last'] = time.time()
            return loaded[name]['model'], 0
        unload_all()  # 几十 GB 的模型，同时只留一个
        start = time.time()
        model = models[name]['load']()
        ms = round((time.time() - start) * 1000)
        loaded[name] = {'model': model, 'last': time.time(), 'load_ms': ms}
        return model, ms


def unload_all():
    loaded.clear()
    gc.collect()
    mx.clear_cache()


def janitor():
    while True:
        time.sleep(30)
        with lock:
            if loaded and all(time.time() - v['last'] > idle_seconds for v in loaded.values()):
                unload_all()
                print('闲置卸载', flush=True)


def run(params):
    action, name = params['action'], params['model']
    if name not in catalog[action]['models']:
        raise ValueError(f'{action} 没有模型 {name}')
    image = read_image(params['image'])
    image.thumbnail((catalog[action]['input'],) * 2)
    image = image.resize((image.width // 16 * 16, image.height // 16 * 16))  # 宽高要是 16 的倍数
    work = out_dir / f'{time.strftime("%H%M%S")}-{action}-{name}'
    input_path, output_path = work.with_suffix('.in.png'), work.with_suffix('.out.png')
    image.save(input_path)

    model, load_ms = get_model(name)
    start = time.time()
    result = model.generate_image(
        seed=params.get('seed', 42),
        prompt=params['prompt'],
        image_paths=[str(input_path)],
        num_inference_steps=models[name]['steps'],
        width=image.width,
        height=image.height,
    )
    ms = round((time.time() - start) * 1000)
    output = result.image
    output.save(output_path)
    return {
        'input': {'src': rel(input_path), 'width': image.width, 'height': image.height},
        'output': {'src': rel(output_path), 'width': output.width, 'height': output.height},
        'ms': ms,
        'load_ms': load_ms,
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
