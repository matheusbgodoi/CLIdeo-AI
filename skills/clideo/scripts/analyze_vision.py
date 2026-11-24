"""Run the optional local MLX model over timestamped frame groups."""
import json
import sys
from pathlib import Path
from time import perf_counter

MODELS = {
    '256m': ('mlx-community/SmolVLM2-256M-Video-Instruct-mlx', '79901655c1a3d7ed6646c91325e3fde47e40e611'),
    '500m': ('mlx-community/SmolVLM2-500M-Video-Instruct-mlx', 'fa57db46815177fbdfd65cc85a2b3416a8332268'),
}
PROMPT = (
    'These are frames from one video segment in chronological order. Describe the main visible subject '
    'and action in one short sentence. Describe only what is visible. If no action is clear, describe the scene. '
    'Use generic descriptions of people and places. Leave out on-screen text.'
)


def main():
    from huggingface_hub import snapshot_download

    repo, revision = MODELS[sys.argv[1]]
    if sys.argv[2:] == ['--download']:
        print(snapshot_download(repo, revision=revision))
        return

    try:
        snapshot = snapshot_download(repo, revision=revision, local_files_only=True)
    except FileNotFoundError:
        sys.exit(f'Model {repo} is missing. Run analyze_vision.py {sys.argv[1]} --download with the MLX interpreter.')

    if not (Path(snapshot) / 'model.safetensors').is_file():
        sys.exit(f'Model {repo} is incomplete. Run analyze_vision.py {sys.argv[1]} --download with the MLX interpreter.')

    import mlx.core as mx
    from mlx_vlm import generate, load
    from mlx_vlm.prompt_utils import apply_chat_template
    from PIL import Image

    groups = json.load(sys.stdin)
    started = perf_counter()
    model, processor = load(snapshot)
    # Use one visual tile per sampled frame, as in SmolVLM2 video inference.
    processor.image_processor.do_resize = False
    processor.image_processor.do_image_splitting = False
    loaded = perf_counter()
    results = []
    for paths in groups:
        frames = []
        for path in paths:
            with Image.open(path) as image:
                frame = image.convert('RGB')
            frame.thumbnail((512, 512), Image.Resampling.LANCZOS)
            frames.append(frame)
        prompt = apply_chat_template(processor, model.config, PROMPT, num_images=len(frames))
        started_segment = perf_counter()
        result = generate(model, processor, prompt, frames, max_tokens=48, temperature=0.0)
        results.append({'description': ' '.join(result.text.split()), 'seconds': perf_counter() - started_segment})

    with open(sys.argv[2], 'w', encoding='utf-8') as destination:
        json.dump({
            'backend': 'mlx-vlm', 'model': repo, 'revision': revision, 'prompt': PROMPT,
            'frameInput': {'longestEdge': 512, 'tilesPerFrame': 1},
            'loadSeconds': loaded - started, 'elapsedSeconds': perf_counter() - started,
            'mlxPeakBytes': mx.get_peak_memory(), 'segments': results,
        }, destination)


if __name__ == '__main__':
    main()
