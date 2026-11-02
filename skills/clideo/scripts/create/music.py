"""music.py --prompt "genre, mood, BPM, instruments, no vocals" --duration 36 --out DIR [--bpm 112] [--seeds 11 22]
          [--host local | --host ssh-host [--wsl]] [--model xl-sft|turbo] [--steps N] [--install] [--force]
Instrumental music generated with ACE-Step 1.5 (MIT per its model card) on this machine or on a GPU host over ssh.
- Nothing is installed unless --install is given: it creates $ACE_HOME (default ~/ace-step on the host), a tools
  venv with uv + huggingface-hub, clones the ACE-Step 1.5 repository, syncs it and downloads the checkpoints
  (turbo bundle; --model xl-sft adds the XL SFT model and the 4B planner, ~24 GB VRAM class).
- One AI on the GPU at a time: on CUDA hosts the job aborts when the GPU is busy (> 5 % utilisation), unless --force.
- Ask ~6 s longer than the film (takes often end early), several seeds, then let the user pick by ear and fit the
  winner with `clideo create extend_music`.
Outputs DIR/music-seed<N>.wav (copied back from a remote host)."""
import argparse, base64, os, shlex, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(); ap.add_argument('--prompt', required=True); ap.add_argument('--duration', type=float, required=True)
ap.add_argument('--out', required=True); ap.add_argument('--bpm', type=int); ap.add_argument('--seeds', type=int, nargs='+', default=[11, 22])
ap.add_argument('--host', default='local'); ap.add_argument('--wsl', action='store_true', help='the ssh host is Windows: run inside WSL')
ap.add_argument('--home', default='~/ace-step'); ap.add_argument('--model', choices=['xl-sft', 'turbo'], default='xl-sft')
ap.add_argument('--steps', type=int); ap.add_argument('--install', action='store_true'); ap.add_argument('--force', action='store_true')
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
import re
if a.host != 'local' and not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._@:-]*', a.host): sys.exit(f'invalid --host: {a.host!r}')
if not re.fullmatch(r'~?[A-Za-z0-9_./-]+', a.home): sys.exit(f'invalid --home: {a.home!r}')
REPO = 'https://github.com/ace-step/ACE-Step-1.5.git'
gen = open(os.path.join(HERE, 'remote', 'ace_gen.py')).read()
model, lm, steps, guidance = (('acestep-v15-xl-sft', 'acestep-5Hz-lm-4B', a.steps or 60, 7.0) if a.model == 'xl-sft' else ('acestep-v15-turbo', 'acestep-5Hz-lm-1.7B', a.steps or 8, 1.0))

job = f'''set -uo pipefail
ACE_HOME={shlex.quote(a.home)}; case "$ACE_HOME" in "~"*) ACE_HOME="$HOME${{ACE_HOME#?}}";; esac; export ACE_HOME
export UV_CACHE_DIR="$ACE_HOME/.uv-cache" UV_PYTHON_INSTALL_DIR="$ACE_HOME/.uv-python" HF_HOME="$ACE_HOME/.hf-home" HF_HUB_DISABLE_TELEMETRY=1 TOKENIZERS_PARALLELISM=false
export PATH="$ACE_HOME/.tools/bin:$HOME/.local/bin:$PATH"
if [ ! -d "$ACE_HOME/repo/.venv" ]; then
  if [ "{int(a.install)}" != 1 ]; then echo "NOT_INSTALLED: ACE-Step is not set up in $ACE_HOME (run with --install)"; exit 3; fi
  mkdir -p "$ACE_HOME" && cd "$ACE_HOME"
  [ -x .tools/bin/uv ] || {{ python3 -m venv .tools && .tools/bin/pip install -q uv "huggingface-hub[cli]"; }}
  [ -d repo ] || git clone -q {REPO} repo
  cd repo && uv sync -q || exit 4
  hf download ACE-Step/Ace-Step1.5 --local-dir checkpoints >/dev/null || exit 5
  if [ "{a.model}" = xl-sft ]; then hf download ACE-Step/acestep-v15-xl-sft --local-dir checkpoints/acestep-v15-xl-sft >/dev/null; hf download ACE-Step/acestep-5Hz-lm-4B --local-dir checkpoints/acestep-5Hz-lm-4B >/dev/null; fi
fi
if command -v nvidia-smi >/dev/null && [ "{int(a.force)}" != 1 ]; then
  u=$(nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits | head -1 | tr -d ' ')
  if [ "${{u:-0}}" -gt 5 ]; then echo "GPU_BUSY ($u %): another AI is running; retry later or pass --force"; exit 6; fi
fi
cd "$ACE_HOME/repo"
echo {shlex.quote(base64.b64encode(gen.encode()).decode())} | base64 -d > clideo_ace_gen.py
mkdir -p "$ACE_HOME/out"
.venv/bin/python clideo_ace_gen.py --prompt {shlex.quote(a.prompt)} --lyrics "[Instrumental]" --duration {a.duration} {f"--bpm {a.bpm}" if a.bpm else ""} --timesig 4 \\
  --model {model} --lm {lm} {"--backend mlx" if a.host == "local" and sys.platform == "darwin" else "--backend vllm --offload"} --steps {steps} --guidance {guidance} --shift 3.0 \\
  --seed {" ".join(map(str, a.seeds))} --out "$ACE_HOME/out/clideo-music-seed{{seed}}.wav" || exit 7
for s in {" ".join(map(str, a.seeds))}; do f="$ACE_HOME/out/clideo-music-seed$s.wav"; [ -f "$f" ] && echo "FILE $s"; done
echo "HOME_DIR $ACE_HOME"
'''
def sh(script):
    if a.host == 'local': cmd = ['bash', '-s']
    else: cmd = ['ssh', '-o', 'ConnectTimeout=10', '--', a.host] + (['wsl.exe', '-e', 'bash', '-s'] if a.wsl else ['bash', '-s'])
    return subprocess.run(cmd, input=script, capture_output=True, text=True)
r = sh(job); print(r.stdout[-3000:]);
if r.returncode: sys.exit(f'music job failed ({r.returncode}): {r.stderr[-1500:]}')
home = next((l.split(' ', 1)[1] for l in r.stdout.splitlines() if l.startswith('HOME_DIR ')), None)
done = {int(l.split()[1]) for l in r.stdout.splitlines() if l.startswith('FILE ') and l.split()[1].lstrip('-').isdigit()}
for seed in a.seeds:   # paths computed here, only for the seeds asked for
    if seed not in done or not home: print(f'seed {seed}: no file'); continue
    path = f'{home}/out/clideo-music-seed{int(seed)}.wav'; dst = os.path.join(a.out, f'music-seed{int(seed)}.wav')
    if a.host == 'local': subprocess.run(['cp', path, dst], check=True)
    else:
        b = sh(f'base64 -w0 {shlex.quote(path)}')
        open(dst, 'wb').write(base64.b64decode(b.stdout.strip()))
    d = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dst], capture_output=True, text=True).stdout.strip()
    print(f'saved {dst} ({d} s)')
