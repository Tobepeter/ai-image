"""指令改图调试用的常驻进程：mflux 要 torch 2.13 以上，和 worker.py 的 torch 2.8 装不到一起，单独一个进程

协议和 worker.py 一样：stdin / stdout 一行一个 JSON
大模型一次只留一个，换模型先卸掉旧的；闲置 10 分钟自动卸载
"""

import json
import sys
import threading
import time
from pathlib import Path

# stdout 只留给 RPC 回复，库打印的东西全部改到 stderr
rpc_out = sys.stdout
sys.stdout = sys.stderr

import edit_models  # noqa: E402
from common import read_image, rel, task  # noqa: E402

out_dir = task / 'playground'
out_dir.mkdir(parents=True, exist_ok=True)
idle_seconds = 600
catalog = json.loads((Path(__file__).parent / 'playground.json').read_text())['actions']

loaded = {}  # 模型名 -> {'model', 'last', 'load_ms'}
lock = threading.Lock()


def get_model(name):
    with lock:
        if name in loaded:
            loaded[name]['last'] = time.time()
            return loaded[name]['model'], 0
        unload_all()  # 几十 GB 的模型，同时只留一个
        start = time.time()
        model = edit_models.load(name)
        edit_models.throttle(model)
        ms = round((time.time() - start) * 1000)
        loaded[name] = {'model': model, 'last': time.time(), 'load_ms': ms}
        return model, ms


def unload_all():
    loaded.clear()
    edit_models.release()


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
    image = edit_models.fit(read_image(params['image']), name)
    work = out_dir / f'{time.strftime("%H%M%S")}-{action}-{name}'
    input_path, output_path = work.with_suffix('.in.png'), work.with_suffix('.out.png')
    image.save(input_path)

    model, load_ms = get_model(name)
    output, ms = edit_models.edit(model, name, input_path, params['prompt'], image.size, params.get('seed', 42))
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
