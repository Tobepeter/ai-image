"""生图批量跑：cases.json 里每题每个模型出一张，已有输出的跳过（可断点续跑）

用法：pnpm generation:run [模型...] [--limit N]，默认全部模型；--limit 1 先冒烟
输出：data/outputs/generation/{模型}/{id}.png，耗时和峰值内存记在 data/reports/generation/timing.json
每步停 0.4 秒把 GPU 让给界面，但还是会卡，批量放在人不用电脑时跑
"""

import json
import sys
import time
from pathlib import Path

import mlx.core as mx
import psutil
from huggingface_hub import snapshot_download

sys.path.append(str(Path(__file__).parents[1] / 'editing'))
from edit_models import release, throttle  # noqa: E402

repo = Path(__file__).resolve().parents[2]
out = repo / 'data/outputs/generation'
timing_path = repo / 'data/reports/generation/timing.json'
cases = json.loads((repo / 'data/input/prompts/generation/cases.json').read_text())
size, seed = 1024, 42
headroom = 8  # GB，给系统和别的程序留的

# steps 用官方默认；memory 是预估占用（GB），跑前要先空出这么多
specs = {
    'z-image-turbo': {'steps': 9, 'memory': 14},
    'flux3-klein': {'steps': 16, 'memory': 16},
    'ming-image-0.2': {'steps': 12, 'memory': 28},
}


def ming_folder():
    # 0.2 没有 mflux 版：它的文字编码器和 VAE 与 0.1 完全相同，拿 0.1 的 5bit 版，其余用官方 0.2 原版拼起来
    official = Path(snapshot_download('inclusionAI/Ming-Image-0.2-Design', allow_patterns=['transformer/*', 'connector/*', 'mlp/*']))
    shared = Path(snapshot_download('mflux-community/ming-image-0-1-mflux-q5', allow_patterns=['mllm/*', 'vae/*']))
    folder = Path.home() / '.cache/ai-image/ming-image-0.2'
    folder.mkdir(parents=True, exist_ok=True)
    for source, names in ((official, ('transformer', 'connector', 'mlp')), (shared, ('mllm', 'vae'))):
        for name in names:
            link = folder / name
            link.unlink(missing_ok=True)
            link.symlink_to(source / name)
    return str(folder)


def load(name):
    if name == 'flux3-klein':
        from mflux.models.common.config import ModelConfig
        from mflux.models.flux3.variants import Flux3Klein

        return Flux3Klein(model_path='mflux-community/flux-3-image-klein-mflux-q8', model_config=ModelConfig.flux3_image_klein())
    if name == 'z-image-turbo':
        from mflux.models.z_image import ZImage

        return ZImage(model_path='mflux-community/z-image-turbo-mflux-q8')
    from mflux.models.ming_image import MingImage

    return MingImage(model_path=ming_folder())


def wait_memory(need):
    while (free := psutil.virtual_memory().available / 1024**3) < need:
        print(f'可用内存 {free:.0f}GB，要 {need}GB，等 30 秒', flush=True)
        time.sleep(30)


args = sys.argv[1:]
limit = int(args.pop(args.index('--limit') + 1)) if '--limit' in args else None
names = [arg for arg in args if arg != '--limit'] or list(specs)
timing = json.loads(timing_path.read_text()) if timing_path.exists() else {}
timing_path.parent.mkdir(parents=True, exist_ok=True)

for name in names:
    folder = out / name
    folder.mkdir(parents=True, exist_ok=True)
    todo = [case for case in cases if not (folder / f'{case["id"]}.png').exists()][:limit]
    print(name, '待跑', len(todo), flush=True)
    if not todo:
        continue
    wait_memory(specs[name]['memory'] + headroom)
    mx.set_cache_limit(2 * 1024**3)
    mx.reset_peak_memory()
    start = time.time()
    model = load(name)
    throttle(model)
    if name == 'ming-image-0.2':
        # 文字编码器很大：先把题目全部编码完就放掉，画图时不占内存
        for case in todo:
            model.encode_prompt(case['prompt'])
        model.release_text_encoder()
    print(f'加载 {time.time() - start:.0f}s', flush=True)
    for i, case in enumerate(todo):
        wait_memory(headroom)
        start = time.time()
        result = model.generate_image(seed=seed, prompt=case['prompt'], num_inference_steps=specs[name]['steps'], width=size, height=size)
        ms = round((time.time() - start) * 1000)
        result.image.save(folder / f'{case["id"]}.png')
        record = timing.setdefault(name, {'ms': {}})
        record['ms'][case['id']] = ms
        record['peak_gb'] = max(record.get('peak_gb', 0), round(mx.get_peak_memory() / 1e9, 1))
        timing_path.write_text(json.dumps(timing, indent=2))
        print(f'{i + 1}/{len(todo)}', case['id'], f'{ms / 1000:.0f}s', f'峰值 {record["peak_gb"]}GB', flush=True)
    del model
    release()
