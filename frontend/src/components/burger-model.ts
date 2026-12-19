import * as THREE from "three";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";

const { PI, sin, cos, abs, pow } = Math;
const { smoothstep, clamp } = THREE.MathUtils;
const noise = new ImprovedNoise();
const grain = (x: number, y: number, z: number, scale: number) =>
  noise.noise(x * scale, y * scale, z * scale);

// Revolve a cross section with a different radius, height and tint at each vertex.
function surface(
  sides: number,
  rows: number,
  material: THREE.MeshStandardMaterial,
  sample: (angle: number, fraction: number) => [number, number, THREE.Color],
) {
  const positions = [], colors = [], uvs = [], indices = [];
  for (let row = 0; row <= rows; row++) {
    for (let i = 0; i < sides; i++) {
      const angle = 2 * PI * i / sides;
      const [r, y, color] = sample(angle, row / rows);
      const x = r * sin(angle), z = r * cos(angle);
      positions.push(x, y, z);
      colors.push(color.r, color.g, color.b);
      const scale = 1 - 0.6 * y;
      uvs.push(x * scale, z * scale);
      if (row === rows) continue;
      const a = row * sides + i, b = row * sides + (i + 1) % sides;
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

function bread(crown: boolean, crumb: THREE.DataTexture) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.53, map: crumb, bumpMap: crumb, bumpScale: 1.12,
  });
  const edge = crown ? 0.085 : 0.155;
  const height = crown ? 0.555 : 0.155;
  const exponent = crown ? 0.87 : 0.48;
  const toast = new THREE.Color(0x9b3308), gold = new THREE.Color(0xf69437);
  const cut = new THREE.Color(0xecab61);
  const shape = (angle: number, t: number) => {
    const r = pow(cos(t), exponent);
    const y = edge + Math.sign(t) * (t > 0 ? height : edge) * pow(abs(sin(t)), exponent);
    const x = r * sin(angle), z = r * cos(angle);
    const fleck = grain(x, y, z, 4) + 0.35 * grain(x, y, z, 15);
    return { r: r * (1 + 0.023 * fleck), y: y + 0.017 * fleck, fleck };
  };
  const bun = surface(112, 38, material, (a, v) => {
    const { r, y, fleck } = shape(a, (v - 0.5) * PI);
    const crust = smoothstep(y, crown ? 0.04 : 0.16, crown ? 0.34 : 0.32);
    const color = gold.clone().lerp(toast, crown ? crust * 0.85 : 1 - crust);
    color.lerp(cut, crown ? 1 - smoothstep(y, 0, 0.08) : smoothstep(y, 0.24, 0.3));
    return [r, y, color.multiplyScalar(1.05 + fleck * 0.73)];
  });
  if (!crown) return bun;

  const seeds = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 8, 5),
    new THREE.MeshStandardMaterial({ color: 0xffdfa4, roughness: 0.5 }), 112,
  );
  const seed = new THREE.Object3D();
  for (let i = 0; i < seeds.count; i++) {
    const a = i * 2.4 + sin(7.23 * i) * 0.21;
    const t = Math.asin(0.19 + 0.8 * (i + 1.2 * sin(i * 21)) / seeds.count);
    const { r, y } = shape(a, t);
    seed.position.set(r * sin(a), y + 0.004, r * cos(a));
    seed.rotation.set(Math.atan(height / Math.tan(t)), a, 0, "YXZ");
    seed.rotateY(3 * sin(9.1 * i));
    seed.scale.set(0.035 + 0.006 * sin(i), 0.012, 0.016);
    seed.updateMatrix();
    seeds.setMatrixAt(i, seed.matrix);
  }
  bun.add(seeds);
  return bun;
}

function patty(crumb: THREE.DataTexture) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.48, map: crumb, bumpMap: crumb, bumpScale: 2.7,
  });
  const char = new THREE.Color(0x1f0c06), beef = new THREE.Color(0x883b1e);
  return surface(192, 72, material, (a, v) => {
    const t = (v - 0.5) * PI;
    const r = cos(t);
    const y = 0.172 * Math.sign(t) * pow(1 - r ** 8, 0.42);
    const x = r * sin(a), z = r * cos(a);
    const sear = grain(x, y, z, 11) + grain(x, y, z, 29) * 0.76 + grain(x, y, z, 56) * 0.56;
    const stripe = smoothstep(sin(23 * x + 6 * z + sear), 0.46, 0.92) * smoothstep(y, 0.1, 0.14);
    const color = char.clone().lerp(beef, clamp(0.52 + sear * 0.97 - stripe * 0.48, 0, 1));
    return [r * (0.972 + 0.046 * sear), y + 0.034 * sear, color];
  });
}

function cheddar() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 });
  const gold = new THREE.Color(0xffa409);
  const slice = (melt: number) => surface(144, 40, material, (a, v) => {
    const t = (v - 0.5) * PI;
    const width = 0.99 / pow(sin(a) ** 8 + cos(a) ** 8, 1 / 8);
    const r = width * pow(cos(t), 0.48);
    const overhang = Math.max(0, r - 0.91);
    const drop = melt * overhang * smoothstep(overhang, 0, 0.35) * (0.76 + 0.09 * sin(7 * a));
    const y = 0.032 * Math.sign(t) * pow(abs(sin(t)), 0.55) - drop;
    return [r - drop * 0.8, y + 0.012 * r * sin(5 * a) + 0.009 * r * sin(9 * a), gold];
  });

  // Blend the slice from flat to draped on the GPU as it lands.
  const cheese = slice(1);
  const flat = slice(0).geometry;
  cheese.geometry.morphAttributes.position = [flat.attributes.position];
  cheese.geometry.morphAttributes.normal = [flat.attributes.normal];
  cheese.updateMorphTargets();
  return cheese;
}

function onions() {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.39 });
  const skin = new THREE.Color(0x842051), flesh = new THREE.Color(0xf3abc8);
  for (const [x, z, radius, tilt] of [[-0.32, 0.17, 0.614, 0.03], [0.22, -0.3, 0.59, -0.065], [0.32, 0.34, 0.54, -0.045]]) {
    const ring = surface(76, 20, material, (a, v) => {
      const t = v * PI * 2;
      const r = radius + 0.058 * Math.sign(cos(t)) * pow(abs(cos(t)), 0.38);
      const y = 0.036 * Math.sign(sin(t)) * pow(abs(sin(t)), 0.4);
      const color = skin.clone().lerp(flesh, smoothstep(abs(y), 0.018, 0.036));
      return [r + 0.018 * sin(3 * a), y + 0.012 * sin(4 * a), color];
    });
    ring.position.set(x, group.children.length * 0.055, z);
    ring.rotation.z = tilt;
    group.add(ring);
  }
  return group;
}

function lettuce() {
  const leaves = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.62,
  });
  const stem = new THREE.Color(0x2d6807), edge = new THREE.Color(0x9bd527);
  for (let i = 0; i < 2; i++) {
    const leaf = surface(224, 29, material, (a, v) => {
      const r = 1 - v;
      const curl = smoothstep(r, 0.46, 1);
      const ripple = sin(11 * a + 8 * r) + 0.58 * sin(21 * a - r * 11) + 0.36 * sin(47 * a + 12 * r);
      const fold = grain(sin(a) * r, i, cos(a) * r, 5);
      const y = curl * (0.061 * ripple + 0.088 * fold) + 0.022 * sin(4 * a) * r;
      const color = stem.clone().lerp(edge, clamp(0.16 + curl * 0.42 + fold * 0.59 + y * 2 + 0.095 * r * sin(33 * a + r * 5), 0, 1));
      return [r * (1.1 + curl * (0.135 * fold + 0.038 * ripple)), y, color];
    });
    leaf.rotation.y = i * 1.7;
    leaf.position.y = i * 0.083;
    leaves.add(leaf);
  }
  return leaves;
}

export function createBurger() {
  // Share a small tile of pores between the crust and the seared beef.
  const bytes = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    const shade = 255 - 125 * Math.random() ** 4;
    bytes[i] = bytes[i + 1] = bytes[i + 2] = shade;
    bytes[i + 3] = 255;
  }
  const crumb = new THREE.DataTexture(bytes, 256, 256);
  crumb.wrapS = crumb.wrapT = THREE.RepeatWrapping;
  crumb.magFilter = THREE.LinearFilter;
  crumb.minFilter = THREE.LinearMipmapLinearFilter;
  crumb.generateMipmaps = true;
  crumb.needsUpdate = true;
  const cheese = cheddar();
  const layers = [
    { mesh: bread(false, crumb), name: "Toasted brioche", height: 0, gap: 0.16, offset: -0.13 },
    { mesh: patty(crumb), name: "Smash patty", height: 0.407, gap: 0.54, offset: 0.13 },
    { mesh: cheese, name: "Melted cheddar", height: 0.608, gap: 0.54, offset: -0.16 },
    { mesh: onions(), name: "Red onion", height: 0.662, gap: 0.61, offset: 0.14 },
    { mesh: lettuce(), name: "Crisp lettuce", height: 0.832, gap: 0.55, offset: -0.1 },
    { mesh: bread(true, crumb), name: "Sesame bun", height: 0.932, gap: 0.6, offset: 0.08 },
  ];
  return { layers, cheese, crumb };
}
