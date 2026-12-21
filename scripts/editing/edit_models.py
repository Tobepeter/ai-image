"""指令改图模型：mflux-community 预量化版，权重在 HF 缓存；gen-worker.py 和 run-instruct.py 共用

mflux 要 torch 2.13 以上，只能在 `uv run --with mflux` 的环境里导入
"""

import gc
import time

from common import weight_path

# steps 用 mflux 默认；size 是长边，Qwen 太慢只跑 768；memory 是跑起来大约占的内存（GB），批量跑前要先空出这么多
specs = {
    'flux3-klein': {'name': 'FLUX 3 Klein', 'steps': 16, 'size': 1024, 'memory': 16},
    'qwen-edit-2511': {'name': 'Qwen-Image-Edit-2511', 'steps': 20, 'size': 768, 'memory': 40},
    'flux3-klein-outpaint': {'name': 'FLUX 3 Klein + 扩图 LoRA', 'steps': 16, 'size': 1024, 'memory': 16},
}
outpaint_lora = 'ausboss/FLUX-3-Image-Klein-Outpaint-LoRA:flux-3-image-klein-outpaint.safetensors'


def load(name):
    import mlx.core as mx
    from mflux.models.common.config import ModelConfig

    # MLX 默认把释放的显存留作缓存、越攒越多；限住缓存，总量超过预估时先回收再分配
    mx.set_cache_limit(2 * 1024**3)
    mx.set_memory_limit(specs[name]['memory'] * 1024**3)

    if name.startswith('flux3-klein'):
        from mflux.models.flux3.variants import Flux3KleinEdit

        # 扩图 LoRA 合进 q8 权重（反量化、合并、再量化），要求画面外圈填 #808080 灰
        lora = {'lora_paths': [weight_path(outpaint_lora)], 'lora_scales': [1.5]} if name == 'flux3-klein-outpaint' else {}
        return Flux3KleinEdit(model_path='mflux-community/flux-3-image-klein-mflux-q8', model_config=ModelConfig.flux3_image_klein(), **lora)
    from mflux.models.qwen.variants.edit.qwen_image_edit import QwenImageEdit

    return QwenImageEdit(model_path='mflux-community/qwen-image-edit-2511-mflux-q6', model_config=ModelConfig.qwen_image_edit_2511())


class Yield:
    # 每步算完停一下，把 GPU 让给界面；GPU 一步算到底不让出，不停的话批量时整机一顿一顿
    def __init__(self, seconds):
        self.seconds = seconds

    def call_in_loop(self, t, seed, prompt, latents, config, time_steps):
        import mlx.core as mx

        mx.eval(latents)
        time.sleep(self.seconds)


def throttle(model, seconds=0.4):
    model.callbacks.register(Yield(seconds))


def fit(image, name):
    # 缩到模型长边，宽高取 16 的倍数
    image = image.copy()
    image.thumbnail((specs[name]['size'],) * 2)
    return image.resize((max(16, image.width // 16 * 16), max(16, image.height // 16 * 16)))


def edit(model, name, paths, prompt, size, seed=42):
    # paths：一张或多张参考图，输出尺寸跟第一张；返回 (输出图, 毫秒)
    start = time.time()
    paths = paths if isinstance(paths, list) else [paths]
    result = model.generate_image(seed=seed, prompt=prompt, image_paths=[str(p) for p in paths], num_inference_steps=specs[name]['steps'], width=size[0], height=size[1])
    return result.image, round((time.time() - start) * 1000)


def release():
    import mlx.core as mx

    gc.collect()
    mx.clear_cache()
