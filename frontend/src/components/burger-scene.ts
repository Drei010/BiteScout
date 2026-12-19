import * as THREE from "three";
import { createBurger } from "./burger-model";

function contactShadow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const shadow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  shadow.addColorStop(0, "rgba(34, 13, 3, .8)");
  shadow.addColorStop(0.45, "rgba(34, 13, 3, .58)");
  shadow.addColorStop(0.68, "rgba(34, 13, 3, .18)");
  shadow.addColorStop(1, "rgba(34, 13, 3, 0)");
  ctx.fillStyle = shadow;
  ctx.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.78, 2.78), new THREE.MeshBasicMaterial({ map, transparent: true }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.014;
  return mesh;
}

export function mountBurger(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return;
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  camera.position.z = 10;

  const key = new THREE.DirectionalLight(0xfff4ec, 2.62);
  key.position.set(-3, 7, 4);
  renderer.shadowMap.enabled = true;
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, far: 15 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.006;
  key.shadow.radius = 3.5;
  const rim = new THREE.DirectionalLight(0xffe3c9, 2.4);
  rim.position.set(3, 2, -5);
  const stack = new THREE.Group();
  const { layers, cheese, crumb } = createBurger();
  const shadow = contactShadow();
  stack.add(...layers.map(({ mesh }) => mesh));
  stack.traverse((mesh) => { mesh.castShadow = mesh.receiveShadow = true; });
  stack.add(shadow);
  scene.add(stack, key, rim, new THREE.HemisphereLight(0xfaffff, 0xffc39a, 1.29));

  let progress = 0;
  let aspect = 1;

  function draw(value: number) {
    progress = value;
    const turn = THREE.MathUtils.smoothstep(value, 0, 1);
    // Leave half a beat at the end to show the finished burger before it scrolls out.
    const beat = value * (layers.length + 0.5);
    let gap = 0;
    layers.forEach(({ mesh, height, gap: spacing, offset }, i) => {
      // Each gap closes independently. Unplaced ingredients travel with the stack below.
      const open = 1 - THREE.MathUtils.smoothstep(beat, Math.max(0, i - 0.38), i + 1);
      gap += spacing * open;
      mesh.position.set(offset * open, height + gap, 0);
      mesh.rotation.set(open * (i === 3 ? 0.067 : 0.023), offset * open * 3, offset * open * 0.51);
    });
    cheese.morphTargetInfluences![0] = 1 - THREE.MathUtils.smoothstep(beat, 2.38, 3.25);
    shadow.material.opacity = 0.45 + 0.55 * Math.min(beat, 1);
    key.shadow.intensity = 0.34 + 0.59 * turn;
    stack.rotation.y = -0.85 + 1.22 * turn;
    stack.position.y = -(1.48 + gap) / 2;
    camera.position.y = 1.85 - 0.62 * turn;
    camera.lookAt(0, 0, 0);
    camera.zoom = 2 / Math.max(2.52 + gap * 0.915 - 0.18 * turn, (3.06 - 0.28 * turn) / aspect);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return layers[Math.floor(beat)]?.name ?? "The full stack";
  }

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    aspect = width / height;
    camera.right = aspect;
    camera.left = -aspect;
    const ratio = Math.min(window.devicePixelRatio, 1.75, Math.sqrt(1_500_000 / (width * height)));
    renderer.setSize(width * ratio, height * ratio, false);
  };
  resize();
  const observer = new ResizeObserver(() => {
    resize();
    draw(progress);
  });
  observer.observe(canvas);

  return {
    draw,
    dispose() {
      observer.disconnect();
      stack.traverse((object) => {
        if (object instanceof THREE.InstancedMesh) object.dispose();
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          object.material.dispose();
        }
      });
      key.shadow.dispose();
      shadow.material.map?.dispose();
      crumb.dispose();
      renderer.resetState();
      renderer.dispose();
    },
  };
}
