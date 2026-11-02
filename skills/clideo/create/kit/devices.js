// devices.js — real devices in a soft studio (Three.js): a GLB per device, its display mesh textured with the frames
// of a screen page (the UI lives INSIDE the glass, never as HTML floating over a model), soft shadows on an invisible
// floor, studio reflections, and camera helpers. Deterministic: nothing animates by itself; set poses per t.
//
//   const S = await Studio(host, W, H);                      // one WebGL layer (use two to rack-focus one of them)
//   const phone = await S.device('models/phone.glb', { screen: 'SCREEN' });
//   await phone.setFrame('frames/phone/00042.jpg');           // or phone.setImage(canvasOrImage)
//   S.camera.position.set(0, 12, 60); S.camera.lookAt(0, 10, 0); S.render();
//   phone.point(.5, .1) → world point on the screen (u, v from its top-left), S.toScreen(v) → frame px
// Models: the user's own or licensed ones (many store/AR models forbid redistribution) — never commit them.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export async function Studio(host, W, H, { fov = 26, exposure = 1, env = .85, shadow = .2, key = '#fff3e6' } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.domElement.style.cssText = 'position:absolute;left:0;top:0'; host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .035).texture; scene.environmentIntensity = env;
  const camera = new THREE.PerspectiveCamera(fov, W / H, 1, 3000);
  // key light with a large soft shadow, a warm rim, a cool fill, sky/ground bounce
  const k = new THREE.DirectionalLight(key, 2.4); k.position.set(-45, 95, 70); k.castShadow = true; k.shadow.mapSize.set(2048, 2048);
  Object.assign(k.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 400 }); k.shadow.radius = 14; k.shadow.blurSamples = 20; k.shadow.bias = -.0003;
  const rim = new THREE.DirectionalLight('#ffe2cf', 1.1); rim.position.set(70, 40, -60);
  const fill = new THREE.DirectionalLight('#f4f1ff', .5); fill.position.set(60, 20, 80);
  scene.add(k, k.target, rim, fill, new THREE.HemisphereLight('#fffaf3', '#e7d3bf', .35));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.ShadowMaterial({ opacity: shadow }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const loader = new GLTFLoader();
  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('image ' + src)); i.src = src; });

  async function device(url, { screen = 'SCREEN', glass = .12 } = {}) {
    const gltf = await loader.loadAsync(url), model = gltf.scene, root = new THREE.Group(); root.add(model); scene.add(root);
    model.traverse(o => { if (!o.isMesh) return; o.castShadow = true;
      const m = o.material; if (m && m.transmission > 0) { m.transmission = 0; m.transparent = true; m.opacity = Math.min(m.opacity ?? 1, .85); }   // heavy and black on alpha canvases
      if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals(); });
    const mesh = model.getObjectByName(screen); if (!mesh) throw new Error(`no "${screen}" mesh in ${url}`);
    // the display is emission with exact colours (no tone mapping); the cover glass adds only a faint reflection
    const tex = new THREE.Texture(); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
    mesh.material = new THREE.MeshPhysicalMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex, roughness: .1, metalness: 0, specularIntensity: .35, envMapIntensity: glass });
    mesh.material.toneMapped = false;
    // screen corners from the mesh's own bounding box (the two largest extents are the display plane)
    mesh.geometry.computeBoundingBox(); const b = mesh.geometry.boundingBox, ext = b.max.clone().sub(b.min);
    const ax = ['x', 'y', 'z'].sort((p, q) => ext[q] - ext[p]); const [wA, hA] = ext[ax[0]] >= ext[ax[1]] ? [ax[0], ax[1]] : [ax[1], ax[0]];
    const corner = (u, v) => { const p = b.min.clone(); p[wA] = b.min[wA] + ext[wA] * u; p[hA] = b.max[hA] - ext[hA] * v; p[ax[2]] = b.max[ax[2]]; return p; };
    let current = null;
    return { root, model, mesh, tex,
      setImage(img) { tex.image = img; tex.needsUpdate = true; },
      async setFrame(src) { if (current === src) return; const img = await loadImg(src).catch(() => null); if (img) { tex.image = img; tex.needsUpdate = true; current = src; } },
      point(u, v) { mesh.updateWorldMatrix(true, false); return corner(u, v).applyMatrix4(mesh.matrixWorld); },
      normal() { const o = this.point(0, 0), r = this.point(1, 0), d = this.point(0, 1); return d.sub(o).cross(r.sub(o)).normalize(); },
      sizeCm() { return ext[wA]; } };
  }
  const toScreen = v => { const p = v.clone().project(camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; };
  // distance at which `cm` of world spans `px` frame pixels vertically (axis 'h') or horizontally ('w')
  const fitDistance = (cm, px, axis = 'h') => { const t = Math.tan(camera.fov * Math.PI / 360); return axis === 'h' ? (cm / 2) / (t * px / H) : (cm / 2) / (t * W / H * px / W); };
  // shots: {look: Vector3, dist, yaw, pitch, ox, oy}; mix eases between two (distance in log space)
  const shot = s => { const p = s.look.clone().add(new THREE.Vector3(Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), Math.cos(s.yaw) * Math.cos(s.pitch)).multiplyScalar(s.dist));
    camera.position.copy(p); camera.lookAt(s.look); camera.setViewOffset(W, H, -(s.ox || 0), -(s.oy || 0), W, H); };
  const mix = (a, b, k) => ({ look: a.look.clone().lerp(b.look, k), dist: Math.exp(Math.log(a.dist) + (Math.log(b.dist) - Math.log(a.dist)) * k),
    yaw: a.yaw + (b.yaw - a.yaw) * k, pitch: a.pitch + (b.pitch - a.pitch) * k, ox: (a.ox || 0) + ((b.ox || 0) - (a.ox || 0)) * k, oy: (a.oy || 0) + ((b.oy || 0) - (a.oy || 0)) * k });
  return { THREE, renderer, scene, camera, device, toScreen, fitDistance, shot, mix, render() { renderer.render(scene, camera); } };
}
