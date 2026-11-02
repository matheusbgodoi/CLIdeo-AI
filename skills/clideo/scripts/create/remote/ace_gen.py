#!/usr/bin/env python3
"""Generate ACE-Step 1.5 clips from the command line (one model load, one clip per seed).

Works on CUDA (LM backend vllm/pt) and on Apple Silicon (LM backend mlx).

Example:
  python gen_clip.py --prompt "instrumental, bright electronic pop" --duration 32 --bpm 112 \
      --model acestep-v15-xl-sft --lm acestep-5Hz-lm-4B --steps 60 --guidance 7 --shift 3 \
      --seed 11 22 33 --out "out/music-seed{seed}.wav"
"""

import argparse
import os
import platform
import shutil
import sys
import time

PROJECT_ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, PROJECT_ROOT)
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

IS_APPLE_SILICON = sys.platform == "darwin" and platform.machine() == "arm64"


def parse_args():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--prompt", required=True, help="Caption: genre, mood, instruments, production (max 512 chars)")
    p.add_argument("--lyrics", default="[Instrumental]", help='Lyrics with [Verse]/[Chorus] tags, or "[Instrumental]"')
    p.add_argument("--duration", type=float, default=30.0, help="Seconds (10-600)")
    p.add_argument("--bpm", type=int, default=None, help="Fixed tempo (30-300); omit to let the LM choose")
    p.add_argument("--key", default="", help='e.g. "C Major", "A minor"; empty = auto')
    p.add_argument("--timesig", default="4", help="2, 3, 4 or 6 (=6/8); empty = auto")
    p.add_argument("--seed", type=int, nargs="+", default=[-1], help="One or more seeds; -1 = random")
    p.add_argument("--steps", type=int, default=8, help="Turbo: 8 (1-20). SFT/base: 50-64")
    p.add_argument("--shift", type=float, default=3.0, help="Timestep shift (1-5); 3.0 recommended for turbo")
    p.add_argument("--guidance", type=float, default=7.0, help="CFG for sft/base; turbo forces 1.0")
    p.add_argument("--model", default="acestep-v15-turbo", help="DiT: acestep-v15-[xl-]turbo|sft|base")
    p.add_argument("--lm", default="acestep-5Hz-lm-1.7B", help='5Hz LM planner (0.6B/1.7B/4B) or "none"')
    p.add_argument("--backend", default="mlx" if IS_APPLE_SILICON else "vllm", help="LM backend: vllm | pt | mlx")
    p.add_argument("--offload", action="store_true", help="Offload models to CPU between phases (low VRAM)")
    p.add_argument("--no-thinking", action="store_true", help="Skip LM chain-of-thought / audio-code planning")
    p.add_argument("--task", default="text2music", choices=["text2music", "cover", "repaint"])
    p.add_argument("--src-audio", default=None, help="Source audio for cover/repaint")
    p.add_argument("--repaint-start", type=float, default=0.0)
    p.add_argument("--repaint-end", type=float, default=-1.0)
    p.add_argument("--repaint-mode", default="balanced", choices=["conservative", "balanced", "aggressive"])
    p.add_argument("--repaint-strength", type=float, default=0.5, help="Balanced mode: 0=keep source, 1=pure regen")
    p.add_argument("--cover-strength", type=float, default=1.0)
    p.add_argument("--format", default="wav", choices=["wav", "flac", "mp3", "wav32"])
    p.add_argument("--out", required=True, help='Output path; may contain "{seed}"')
    return p.parse_args()


def output_path(template, seed, index, count):
    if "{seed}" in template:
        return template.format(seed=seed)
    if count == 1:
        return template
    root, ext = os.path.splitext(template)
    return f"{root}-{index + 1}{ext}"


def release_cached_memory():
    """Return cached allocator blocks between clips (XL + 4B LM leaves ~1.4 GB free on 24 GB)."""
    import gc

    import torch

    gc.collect()
    if torch.cuda.is_available():
        torch.cuda.empty_cache()


def main():
    args = parse_args()
    if args.backend == "mlx":
        os.environ.setdefault("ACESTEP_LM_BACKEND", "mlx")
    from acestep.handler import AceStepHandler
    from acestep.inference import GenerationConfig, GenerationParams, generate_music
    from acestep.llm_inference import LLMHandler

    t_start = time.time()
    dit = AceStepHandler()
    msg, ok = dit.initialize_service(
        project_root=PROJECT_ROOT, config_path=args.model, device="auto", offload_to_cpu=args.offload
    )
    if not ok:
        sys.exit(f"DiT init failed: {msg}")

    llm = LLMHandler()
    use_lm = args.lm.lower() != "none"
    if use_lm:
        msg, ok = llm.initialize(
            checkpoint_dir=os.path.join(PROJECT_ROOT, "checkpoints"),
            lm_model_path=args.lm,
            backend=args.backend,
            device="auto",
            offload_to_cpu=args.offload,
            dtype=None,
        )
        if not ok:
            sys.exit(f"LM init failed: {msg}")
    print(f"TIMING load={time.time() - t_start:.1f}s", flush=True)

    save_dir = os.path.join(PROJECT_ROOT, "output", "gen_clip")
    os.makedirs(save_dir, exist_ok=True)
    for index, seed in enumerate(args.seed):
        params = GenerationParams(
            task_type=args.task,
            caption=args.prompt,
            lyrics=args.lyrics,
            instrumental=args.lyrics.strip().lower() == "[instrumental]",
            bpm=args.bpm,
            keyscale=args.key,
            timesignature=args.timesig,
            duration=args.duration,
            inference_steps=args.steps,
            guidance_scale=args.guidance,
            shift=args.shift,
            seed=seed,
            thinking=use_lm and not args.no_thinking,
            src_audio=args.src_audio,
            repainting_start=args.repaint_start,
            repainting_end=args.repaint_end,
            chunk_mask_mode="explicit" if args.task == "repaint" else "auto",
            repaint_mode=args.repaint_mode,
            repaint_strength=args.repaint_strength,
            audio_cover_strength=args.cover_strength,
        )
        config = GenerationConfig(
            batch_size=1,
            audio_format=args.format,
            use_random_seed=seed < 0,
            seeds=None if seed < 0 else [seed],
        )
        t_gen = time.time()
        result = generate_music(dit, llm, params=params, config=config, save_dir=save_dir)
        gen_secs = time.time() - t_gen
        if not result.success:
            sys.exit(f"Generation failed (seed {seed}): {result.error or result.status_message}")

        audio = result.audios[0]
        used_seed = audio.get("params", {}).get("seed", seed)
        out = output_path(args.out, used_seed, index, len(args.seed))
        os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
        shutil.copyfile(audio["path"], out)
        print(f"OUTPUT seed={used_seed} generate={gen_secs:.1f}s path={out}", flush=True)
        release_cached_memory()
    print(f"TIMING total={time.time() - t_start:.1f}s", flush=True)


if __name__ == "__main__":
    main()
