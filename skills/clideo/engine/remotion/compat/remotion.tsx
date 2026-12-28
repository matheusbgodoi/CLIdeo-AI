/**
 * The small frame API CLIdeo compositions import as "remotion", implemented on React and the HyperFrames seek
 * protocol. Original code (MIT): no Remotion package is installed or bundled. `scripts/render.mjs` aliases the module
 * name to this file, so existing per-reel compositions keep their imports.
 *
 * Rules: a picture is a function of the frame alone; async work holds the frame through delayRender/continueRender.
 */
import React from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export type VideoConfig = { id: string; fps: number; width: number; height: number; durationInFrames: number };
type Metadata = Partial<Omit<VideoConfig, "id">> & { props?: Record<string, unknown> };
export type CalculateMetadataFunction<P> = (input: {
  props: P;
  defaultProps: P;
  compositionId: string;
  abortSignal: AbortSignal;
}) => Metadata | Promise<Metadata>;
type AnyProps = Record<string, unknown>;

const Frame = React.createContext(0);
/** frame number at which the enclosing sequences start, in composition frames */
const Offset = React.createContext(0);
const Config = React.createContext<VideoConfig | null>(null);

export const useCurrentFrame = () => React.useContext(Frame);
export const useVideoConfig = (): VideoConfig => {
  const config = React.useContext(Config);
  if (!config) throw new Error("useVideoConfig needs a composition");
  return config;
};

export const AbsoluteFill = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function AbsoluteFill({ style, ...props }, ref) {
    const base: React.CSSProperties = {
      position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%",
      display: "flex", flexDirection: "column",
    };
    return <div ref={ref} {...props} style={{ ...base, ...style }} />;
  },
);

export const Sequence: React.FC<{
  from?: number;
  durationInFrames?: number;
  layout?: "absolute-fill" | "none";
  name?: string;
  style?: React.CSSProperties;
  className?: string;
  children?: React.ReactNode;
}> = ({ from = 0, durationInFrames = Infinity, layout = "absolute-fill", style, className, children }) => {
  const frame = useCurrentFrame();
  const offset = React.useContext(Offset);
  const parent = useVideoConfig();
  const length = Math.max(0, Math.min(parent.durationInFrames - from, durationInFrames));
  const config = React.useMemo(() => ({ ...parent, durationInFrames: length }), [parent, length]);
  if (frame < from || frame >= from + length) return null;
  return (
    <Offset.Provider value={offset + from}>
      <Frame.Provider value={frame - from}>
        <Config.Provider value={config}>
          {layout === "none" ? children : <AbsoluteFill style={style} className={className}>{children}</AbsoluteFill>}
        </Config.Provider>
      </Frame.Provider>
    </Offset.Provider>
  );
};

// ---------------------------------------------------------------- numbers

type Extrapolate = "extend" | "clamp" | "identity" | "wrap";
export type InterpolateOptions = {
  easing?: (t: number) => number;
  extrapolateLeft?: Extrapolate;
  extrapolateRight?: Extrapolate;
};

export const interpolate = (x: number, input: readonly number[], output: readonly number[], options: InterpolateOptions = {}) => {
  if (input.length < 2 || input.length !== output.length) throw new Error("interpolate needs matching ranges of two or more values");
  if (input.some((v, i) => Number.isNaN(v) || (i > 0 && v <= input[i - 1]))) throw new Error(`interpolate needs a strictly increasing input range: ${input}`);
  if (!Number.isFinite(x)) throw new Error("interpolate needs a finite input");
  const last = input.length - 1;
  let i = 1;
  while (i < last && x >= input[i]) i++;
  const [x0, x1, y0, y1] = [input[i - 1], input[i], output[i - 1], output[i]];
  const outside = x < input[0] ? options.extrapolateLeft : x > input[last] ? options.extrapolateRight : undefined;
  if (outside === "identity") return x;
  let v = x;
  if (outside === "clamp") v = x < input[0] ? input[0] : input[last];
  if (outside === "wrap") v = x0 + ((((x - x0) % (x1 - x0)) + (x1 - x0)) % (x1 - x0));
  if (y0 === y1) return y0;
  const t = (v - x0) / (x1 - x0);
  return y0 + (options.easing ? options.easing(t) : t) * (y1 - y0);
};

type Ease = (t: number) => number;
const cubicBezier = (x1: number, y1: number, x2: number, y2: number): Ease => {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => {
    if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1;
    let low = 0, high = 1, t = x;
    for (let i = 0; i < 60 && high - low > 1e-12; i++) {
      t = (low + high) / 2;
      if (at(x1, x2, t) < x) low = t; else high = t;
    }
    return at(y1, y2, t);
  };
};
const inOut = (ease: Ease): Ease => (t) => (t < 0.5 ? ease(t * 2) / 2 : 1 - ease((1 - t) * 2) / 2);
const quad: Ease = (t) => t * t;
const cubic: Ease = (t) => t * t * t;
export const Easing = {
  linear: ((t) => t) as Ease,
  ease: cubicBezier(0.42, 0, 1, 1),
  quad,
  cubic,
  poly: (n: number): Ease => (t) => t ** n,
  sin: ((t) => 1 - Math.cos((t * Math.PI) / 2)) as Ease,
  circle: ((t) => 1 - Math.sqrt(1 - t * t)) as Ease,
  exp: ((t) => 2 ** (10 * (t - 1))) as Ease,
  back: (s = 1.70158): Ease => (t) => t * t * ((s + 1) * t - s),
  bezier: cubicBezier,
  in: (ease: Ease): Ease => ease,
  out: (ease: Ease): Ease => (t) => 1 - ease(1 - t),
  inOut,
};

export type SpringConfig = { damping?: number; mass?: number; stiffness?: number; overshootClamping?: boolean };
/** A damped oscillator released at `from`, solved in closed form. */
export const spring = ({ frame, fps, config = {}, from = 0, to = 1, delay = 0 }: {
  frame: number; fps: number; config?: SpringConfig; from?: number; to?: number; delay?: number;
}) => {
  const { damping = 10, mass = 1, stiffness = 100, overshootClamping = false } = config;
  const t = Math.max(0, frame - delay) / fps;
  const omega = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  let rest: number;
  if (zeta < 1) {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    rest = Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + ((zeta * omega) / wd) * Math.sin(wd * t));
  } else rest = Math.exp(-omega * t) * (1 + omega * t);
  const value = from + (to - from) * (1 - rest);
  return overshootClamping ? (to >= from ? Math.min(value, to) : Math.max(value, to)) : value;
};

/** Seeded number in [0, 1): 32-bit string hash into mulberry32. */
export const random = (seed: number | string | null) => {
  if (seed === null) throw new Error("random(null) is not repeatable: pass a seed");
  let a = typeof seed === "number" ? seed * 10000000000 : [...String(seed)].reduce((h, c) => ((h << 5) - h + c.charCodeAt(0)) | 0, 0);
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), a | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ---------------------------------------------------------------- async holds and assets

const holds = new Map<number, string>();
let nextHold = 1;
let failure: Error | null = null;
let wake: (() => void)[] = [];
const notify = () => { const list = wake; wake = []; list.forEach((f) => f()); };
export const delayRender = (label = "delayRender") => { holds.set(nextHold, label); return nextHold++; };
export const continueRender = (handle: number) => { holds.delete(handle); notify(); };
export const cancelRender = (error: unknown) => {
  failure = error instanceof Error ? error : new Error(String(error));
  notify();
  throw failure;
};

type Media = { kind: "video" | "audio"; src: string; at: number; source: number; volume: number; muted: boolean };
type Job = {
  /** picture folder of each video source, filled in after the discovery pass */
  videos?: Record<string, { dir: string; ext: string; first: number; last: number }>;
  composition: string;
  props: AnyProps;
  start?: number;
};
const job = (): Job => (window as never as { CLIDEO_JOB: Job }).CLIDEO_JOB;
let seen: Media[] = [];
const local = (src: string) => (src.startsWith("file://") ? `files${encodeURI(decodeURI(src.slice(7)))}` : src);

export const staticFile = (path: string) => `public/${path.replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/")}`;

type MediaProps = {
  src: string;
  muted?: boolean;
  volume?: number | ((frame: number) => number);
  startFrom?: number;
  trimBefore?: number;
  endAt?: number;
  trimAfter?: number;
  playbackRate?: number;
};
const useMedia = (kind: Media["kind"], p: MediaProps) => {
  const frame = useCurrentFrame();
  const offset = React.useContext(Offset);
  const source = Math.round(frame * (p.playbackRate ?? 1)) + (p.startFrom ?? p.trimBefore ?? 0);
  const end = p.endAt ?? p.trimAfter;
  const live = end === undefined || source < end;
  const volume = typeof p.volume === "function" ? p.volume(frame) : (p.volume ?? 1);
  if (live) seen.push({ kind, src: p.src, at: frame + offset, source, volume, muted: Boolean(p.muted) });
  return { source, live };
};

type VideoProps = MediaProps & Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> & { transparent?: boolean };
export const OffthreadVideo: React.FC<VideoProps> = (props) => {
  const { src, muted: _m, volume: _v, startFrom: _s, trimBefore: _tb, endAt: _e, trimAfter: _ta, playbackRate: _r, transparent: _t, ...rest } = props;
  const { source, live } = useMedia("video", props);
  const strip = job().videos?.[src];
  if (!live || !strip) return null;
  const n = Math.min(strip.last, Math.max(strip.first, source));
  return <img {...rest} src={`${strip.dir}/${String(n).padStart(6, "0")}.${strip.ext}`} />;
};
export const Video = OffthreadVideo;
export const Audio: React.FC<MediaProps> = (props) => { useMedia("audio", props); return null; };
export const Img = React.forwardRef<HTMLImageElement, React.ImgHTMLAttributes<HTMLImageElement>>(function Img({ src, ...rest }, ref) {
  return <img ref={ref} {...rest} src={src && local(src)} />;
});

// ---------------------------------------------------------------- composition registry and seeking

type CompositionProps = Partial<VideoConfig> & {
  id: string;
  component: React.ComponentType<never>;
  defaultProps?: AnyProps;
  calculateMetadata?: CalculateMetadataFunction<never>;
};
const Registry = React.createContext<((c: CompositionProps) => void) | null>(null);
export const Composition = (props: any): React.ReactElement | null => { // eslint-disable-line @typescript-eslint/no-explicit-any
  React.useContext(Registry)?.(props as CompositionProps);
  return null;
};
export const Still = Composition;

let Root: React.ComponentType | null = null;
export const registerRoot = (component: React.ComponentType) => { Root = component; };

/** Resolve once nothing holds the frame and every picture in the page is decoded. */
const settled = async () => {
  for (;;) {
    if (failure) throw failure;
    await Promise.all([...document.images].filter((i) => i.getAttribute("src")).map((i) => i.decode().catch(() => { throw new Error(`Image failed: ${i.src}`); })));
    if (!holds.size) {
      await document.fonts.ready;
      flushSync(() => {});
      if (!holds.size && [...document.images].every((i) => i.complete)) return;
    }
    if (holds.size) await new Promise<void>((done) => wake.push(done));
  }
};

/** One still frame of a component, for server-side tests. */
export const FrameHost: React.FC<{ config: VideoConfig; frame: number; children?: React.ReactNode }> = ({ config, frame, children }) => (
  <Config.Provider value={config}><Frame.Provider value={frame}>{children}</Frame.Provider></Config.Provider>
);

/** Called by the generated page. Returns the resolved size and length. */
export const mount = async (element: HTMLElement) => {
  if (!Root) throw new Error("The entry must call registerRoot");
  const list: CompositionProps[] = [];
  const probe = createRoot(document.createElement("div"));
  flushSync(() => probe.render(<Registry.Provider value={(c) => list.push(c)}>{React.createElement(Root!)}</Registry.Provider>));
  probe.unmount();
  const { composition, props: input, start = 0 } = job();
  const found = list.find((c) => c.id === composition);
  if (!found) throw new Error(`No composition "${composition}". Registered: ${[...new Set(list.map((c) => c.id))].join(", ")}`);
  const defaults = found.defaultProps ?? {};
  let props: AnyProps = { ...defaults, ...input };
  const meta = await found.calculateMetadata?.({ props, defaultProps: defaults, compositionId: found.id, abortSignal: new AbortController().signal } as never);
  if (meta?.props) props = meta.props;
  const config: VideoConfig = {
    id: found.id,
    fps: meta?.fps ?? found.fps ?? 30,
    width: meta?.width ?? found.width ?? 1080,
    height: meta?.height ?? found.height ?? 1920,
    durationInFrames: meta?.durationInFrames ?? found.durationInFrames ?? 1,
  };
  const root = createRoot(element);
  const Component = found.component as React.ComponentType<AnyProps>;
  const show = async (frame: number) => {
    seen = [];
    flushSync(() => root.render(
      <FrameHost config={config} frame={frame}><AbsoluteFill><Component {...props} /></AbsoluteFill></FrameHost>,
    ));
    await settled();
    return seen;
  };
  const at = (seconds: number) => Math.min(config.durationInFrames - 1, start + Math.floor(seconds * config.fps + 1e-3));
  window.addEventListener("hf-seek", (event) => {
    const { time, waitUntil } = (event as CustomEvent<{ time: number; waitUntil?: (p: Promise<unknown>) => void }>).detail;
    const work = show(at(time));
    if (waitUntil) waitUntil(work);
  });
  await show(start);
  return { ...config, show };
};
