import {spawnSync} from 'node:child_process';

export function capture(command, args, options = {}) {
  const result = spawnSync(command, args, {encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, ...options});
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed (${result.status ?? result.signal}):\n${result.stderr ?? ''}`);
  return result.stdout;
}

/** Decode the rendered file. This establishes technical properties, never editorial acceptance. */
export function inspectFilm(spec, video, {scale = 1, alpha = false} = {}) {
  if (!(Number.isFinite(scale) && scale > 0 && scale <= 1)) throw new Error('scale must be > 0 and <= 1');
  const probe = JSON.parse(capture('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', video]));
  const stream = probe.streams.find(s => s.codec_type === 'video');
  if (!stream) throw new Error('Rendered file has no video stream');
  const [n, d] = stream.avg_frame_rate.split('/').map(Number);
  const failures = [];
  if (stream.width !== Math.round(spec.width * scale) || stream.height !== Math.round(spec.height * scale)) failures.push('dimensions differ from manifest/scale');
  if (Math.abs(n / d - spec.fps) > 0.001) failures.push('fps differs from manifest');
  if (Number(stream.nb_read_frames) !== spec.durationInFrames) failures.push('decoded frame count differs from manifest');
  if (alpha ? stream.codec_name !== 'prores' : stream.codec_name !== 'h264' || stream.pix_fmt !== 'yuv420p') failures.push('codec/pixel format differs from the requested delivery');
  if (probe.streams.some(s => s.codec_type === 'audio')) failures.push('scene picture must be silent; mix audio in the outer CLIdeo plan');
  let alphaObserved = null;
  if (alpha) {
    if (!/yuva|rgba|argb|bgra|gbrap/.test(stream.pix_fmt)) failures.push('alpha pixel format is absent');
    else {
      const info = capture('ffmpeg', ['-hide_banner', '-v', 'error', '-i', video, '-an', '-vf',
        'format=yuva444p,alphaextract,signalstats,metadata=print:key=lavfi.signalstats.YMIN:file=-', '-f', 'null', '-']);
      const values = [...info.matchAll(/lavfi\.signalstats\.YMIN=(\d+(?:\.\d+)?)/g)].map(m => Number(m[1]));
      alphaObserved = values.length > 0 && values.some(value => value < 255);
      if (!alphaObserved) failures.push('no decoded transparent pixels observed');
    }
  }
  return {technical: failures.length ? 'fail' : 'pass', editorial: 'not-reviewed', visual: 'not-reviewed',
    file: video, expectedFrames: spec.durationInFrames, width: stream.width, height: stream.height,
    fps: n / d, decodedFrames: Number(stream.nb_read_frames), codec: stream.codec_name,
    pixelFormat: stream.pix_fmt, audioPresent: probe.streams.some(s => s.codec_type === 'audio'),
    alphaObserved, failures};
}
