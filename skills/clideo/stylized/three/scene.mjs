import * as THREE from "three";
import {
  BloomEffect,
  ChromaticAberrationEffect,
  DepthOfFieldEffect,
  EffectComposer,
  EffectPass,
  NoiseEffect,
  RenderPass,
  BlendFunction,
} from "postprocessing";

window.start = async ({ width, height, fps, frames, fov, truck, dolly, layers, overscan }) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 50);
  const loader = new THREE.TextureLoader();
  for (const { image, distance } of layers) {
    const map = await loader.loadAsync(image);
    map.colorSpace = THREE.SRGBColorSpace;
    const h = 2 * distance * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * overscan;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(h * camera.aspect, h),
      new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.1 }),
    );
    mesh.position.z = -distance;
    scene.add(mesh);
  }
  const motes = new THREE.BufferGeometry();
  const points = new Float32Array(48 * 3);
  motes.setAttribute("position", new THREE.BufferAttribute(points, 3));
  scene.add(new THREE.Points(motes, new THREE.PointsMaterial({ color: 0xffe59f, size: 0.025 })));
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const focus = new DepthOfFieldEffect(camera, {
    worldFocusDistance: 9,
    worldFocusRange: 6,
    bokehScale: 1.2,
  });
  const noise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY });
  noise.blendMode.opacity.value = 0.11;
  composer.addPass(new EffectPass(camera, focus));
  composer.addPass(
    new EffectPass(
      camera,
      new BloomEffect({ intensity: 0.29, luminanceThreshold: 0.72 }),
      new ChromaticAberrationEffect({ offset: new THREE.Vector2(0.00055, 0.00012) }),
      noise,
    ),
  );
  const gl = renderer.getContext();
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  window.frame = (index) => {
    const u = index / (frames - 1);
    const t = index / fps;
    camera.position.set(truck * u, 0, -dolly * u);
    for (let i = 0; i < points.length / 3; i++) {
      points[i * 3] = ((i * 3.715) % 8) - 4 + 0.16 * Math.sin(i + t);
      points[i * 3 + 1] = ((i * 1.141) % 4) - 2 + 0.16 * t;
      points[i * 3 + 2] = -5 - (i % 4);
    }
    motes.attributes.position.needsUpdate = true;
    composer.render(0);
    if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw new Error("WebGL error");
    return renderer.domElement.toDataURL("image/png").split(",")[1];
  };
  return debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : "unknown";
};
