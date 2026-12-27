// The 3D scene: studio, car, charge port, charger and cable. Loaded on demand by the card.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { CHARGERS, prism, roundedRect } from './chargers.js';
import { mountPort } from './port.js';

const BACKGROUND = '#18181a';
// The models have z up and share their origin: this centres them and puts the tyres on the floor.
const CAR_OFFSET = [1.172, 0.0215, -1.766];
// Behind the left rear wheel, turned a little towards the camera.
const CHARGER_POSITION = [3.45, 0, 0.72];
const CHARGER_TURN = -0.42;
const VIEWS = {
  parked: { from: [-4.7, 1.35, 4.5], at: [0, 0.62, 0], size: [5.0, 1.9] },
  charging: { from: [3.5, 2.05, 7.4], at: [1.05, 0.88, 0.3], size: [6.3, 2.85] },
};
const FOV = 26;
const PLATE_WIDTHS = { car_plate_front: 0.36, car_plate_rear: 0.52 };

const modelCache = new Map();
function loadModel(url) {
  if (!modelCache.has(url)) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const request = loader.loadAsync(url);
    request.catch(() => modelCache.delete(url));
    modelCache.set(url, request);
  }
  return modelCache.get(url);
}

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const EU_COUNTRIES = 'A B BG CY CZ D DK E EST F FIN GR H HR I IRL L LT LV M NL P PL RO S SK SLO'.split(' ');

/* Light that the rear bar throws on the grey panel under it: full at the top, fading downwards and at the ends. */
function glowTexture() {
  return canvasTexture(256, 128, (ctx) => {
    const down = ctx.createLinearGradient(0, 0, 0, 128);
    down.addColorStop(0, '#fff');
    down.addColorStop(0.22, '#d8d8d8');
    down.addColorStop(0.42, '#6a6a6a');
    down.addColorStop(0.68, '#1c1c1c');
    down.addColorStop(1, '#000');
    ctx.fillStyle = down;
    ctx.fillRect(0, 0, 256, 128);
    const ends = ctx.createLinearGradient(215, 0, 256, 0);
    ends.addColorStop(0, 'rgba(0, 0, 0, 0)');
    ends.addColorStop(1, '#000');
    ctx.fillStyle = ends;
    ctx.fillRect(215, 0, 41, 128);
  });
}

/* European plate, blank unless the owner writes something on it. The country goes on the left blue band. */
function plateTexture(text, country, width) {
  const h = Math.round((1024 * 0.11) / width);
  return canvasTexture(1024, h, (ctx) => {
    const band = h * 0.36;
    // only Italy and France have the second blue band
    const right = !country || country === 'I' || country === 'F' ? band : 0;
    ctx.fillStyle = '#f2f3f3';
    ctx.fillRect(0, 0, 1024, h);
    ctx.fillStyle = '#0b3f9c';
    ctx.fillRect(0, 0, band, h);
    ctx.fillRect(1024 - right, 0, right, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (country) {
      ctx.fillStyle = '#f6f7f7';
      ctx.font = `700 ${h * 0.27}px Arial,sans-serif`;
      ctx.fillText(country, band / 2, h * 0.76, band * 0.84);
    }
    if (EU_COUNTRIES.includes(country)) {
      ctx.fillStyle = '#ffd633';
      ctx.font = `${h * 0.1}px Arial,sans-serif`;
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6;
        ctx.fillText('★', band / 2 + Math.sin(angle) * h * 0.12, h * 0.3 - Math.cos(angle) * h * 0.12);
      }
    }
    ctx.fillStyle = '#16171a';
    ctx.font = `700 ${h * 0.74}px "Arial Narrow",Arial,sans-serif`;
    const middle = (band + 1024 - right) / 2;
    if (text) ctx.fillText(text, middle, h * 0.54, (1024 - band - right) * 0.86);
  });
}

/* soft light from above, no hard white panels in the reflections */
function studioEnvironment(renderer) {
  const scene = new THREE.Scene();
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader:
      'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 v;
      void main(){
        vec3 n=normalize(v);float h=n.y;
        float top=smoothstep(.15,.95,h);
        float line=exp(-pow((h-.34)/.13,2.))*.55;
        float base=mix(.09,.13,smoothstep(-1.,.1,h));
        gl_FragColor=vec4(vec3(.93,.96,1.)*(base+top*1.15+line*(.5+.5*n.z*n.z)),1.);
      }`,
  });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(20, 48, 32), material);
  scene.add(sphere);
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.02);
  generator.dispose();
  sphere.geometry.dispose();
  material.dispose();
  return target;
}

/* light that runs along the cable towards the car */
function flowMaterial(cable, flow, uniforms) {
  const material = new THREE.MeshStandardMaterial({ color: cable, roughness: 0.6 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { flowColor: { value: new THREE.Color(flow) } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vAlong;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvAlong = uv.x;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vAlong;uniform float flowTime;uniform float flowOn;uniform float flowLength;uniform vec3 flowColor;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float wave = fract(vAlong * flowLength / 0.62 - flowTime * 1.15);
        float pulse = smoothstep(0.35, 0.9, wave) * (1.0 - smoothstep(0.93, 1.0, wave));
        totalEmissiveRadiance += flowColor * flowOn * (0.12 + 1.9 * pulse);`,
      );
  };
  return material;
}

export class ChargingScene {
  constructor(container, { car, modelUrl, paint, plate, plateCountry, zoom, onFrame }) {
    this.container = container;
    this.options = { car, modelUrl, paint, plate, plateCountry };
    this.onFrame = onFrame;
    this.state = { charger: undefined, show: false, charging: false };
    this.uniforms = { flowTime: { value: 0 }, flowOn: { value: 0 }, flowLength: { value: 3 } };
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.visible = true;
    this.dirty = true;
    this.buildStudio(zoom);
  }

  buildStudio(zoom) {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    this.renderer = renderer;
    this.container.append(renderer.domElement);

    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color(BACKGROUND);
    this.environment = studioEnvironment(renderer);
    scene.environment = this.environment.texture;
    scene.environmentIntensity = 0.95;

    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
    const controls = (this.controls = new OrbitControls(this.camera, renderer.domElement));
    Object.assign(controls, {
      enableDamping: true,
      dampingFactor: 0.07,
      enablePan: false,
      enableZoom: zoom === true,
      minDistance: 1.2,
      maxDistance: 26,
      maxPolarAngle: 1.54,
    });
    // Vertical swipes keep scrolling the dashboard; horizontal ones turn the car.
    renderer.domElement.style.touchAction = zoom ? 'none' : 'pan-y';
    controls.addEventListener('start', () => {
      this.flight = null;
      this.touched = true;
    });
    controls.addEventListener('change', () => (this.dirty = true));
    this.goHome = () => {
      this.touched = false;
      this.fly();
    };
    renderer.domElement.addEventListener('dblclick', this.goHome);

    const sun = new THREE.DirectionalLight(0xffffff, 1.1);
    sun.position.set(-3, 7, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 6;
    Object.assign(sun.shadow.camera, { left: -4.6, right: 4.6, top: 4, bottom: -4, near: 1, far: 14 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    scene.add(sun, new THREE.HemisphereLight(0xe6ecf4, 0x9a9ca0, 0.9));

    // Polished floor: a mirrored copy of the scene under a half transparent disc.
    const glow = canvasTexture(512, 512, (ctx) => {
      const g = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
      g.addColorStop(0, '#55575c');
      g.addColorStop(0.45, '#333438');
      g.addColorStop(1, BACKGROUND);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
    });
    const flat = (geometry, material, y = 0) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = y;
      scene.add(mesh);
      return mesh;
    };
    flat(
      new THREE.CircleGeometry(11, 96),
      new THREE.MeshBasicMaterial({ map: glow, transparent: true, opacity: 0.9, toneMapped: false }),
    ).renderOrder = -1;
    const shadows = flat(
      new THREE.CircleGeometry(11, 64),
      new THREE.ShadowMaterial({ opacity: 0.45 }),
      0.002,
    );
    shadows.receiveShadow = true;

    this.world = new THREE.Group();
    this.mirror = new THREE.Group();
    this.mirror.scale.y = -1;
    scene.add(this.world, this.mirror);
  }

  async load() {
    const gltf = await loadModel(this.options.modelUrl);
    if (this.disposed) return;
    this.materials = new Map();
    const own = (material) => {
      if (!this.materials.has(material.name))
        this.materials.set(material.name, this.prepare(material.clone()));
      return this.materials.get(material.name);
    };
    this.ports = [this.world, this.mirror].map((parent) => {
      const model = gltf.scene.clone(true);
      model.rotation.x = -Math.PI / 2;
      model.position.set(...CAR_OFFSET);
      model.traverse((node) => {
        if (!node.isMesh) return;
        node.material = own(node.material);
        const { name } = node.material;
        node.castShadow = parent === this.world && !/glass/.test(name);
        node.receiveShadow = parent === this.world && !/light/.test(name);
      });
      parent.add(model);
      this.car ??= model;
      return mountPort(model.getObjectByName('car_model'), this.options.car);
    });
    this.ready = true;
    this.apply(true);
  }

  prepare(material) {
    const { name } = material;
    if (/glass|gloss|handle/.test(name)) material.envMapIntensity = 0.55;
    if (PLATE_WIDTHS[name]) material.map = this.plateMap(name);
    if (name === 'car_tail_panel') {
      material.emissive.setRGB(0.8, 0, 0.004);
      material.emissiveMap = glowTexture();
    }
    if (name === 'car_paint' && this.options.paint)
      material.color.setRGB(...this.options.paint, THREE.SRGBColorSpace);
    if (/wordmark|chrome|light|tail_red/.test(name)) {
      material.polygonOffset = true;
      material.polygonOffsetFactor = material.polygonOffsetUnits = -1;
    }
    return material;
  }

  plateMap(name) {
    const { plate, plateCountry } = this.options;
    return plateTexture(plate, plateCountry, PLATE_WIDTHS[name]);
  }

  /** Writes on the plates without loading the car again. */
  setPlate(plate, plateCountry) {
    if (plate === this.options.plate && plateCountry === this.options.plateCountry) return;
    Object.assign(this.options, { plate, plateCountry });
    for (const name of Object.keys(PLATE_WIDTHS)) {
      const material = this.materials?.get(name);
      if (!material) continue;
      material.map?.dispose();
      material.map = this.plateMap(name);
    }
    this.dirty = true;
  }

  /** charger: one of CHARGERS; show: stand it next to the car, plugged in; charging: light in the cable. */
  setState(next) {
    const before = this.state;
    this.state = { ...before, ...next };
    if (!this.ready) return;
    const rebuild = before.charger !== this.state.charger || before.show !== this.state.show;
    const plug = before.plugged !== this.state.plugged;
    this.uniforms.flowOn.value = this.state.charging ? 1 : 0;
    this.dirty = true;
    if (rebuild || plug) this.apply(false);
  }

  apply(first) {
    const { charger, show, plugged, charging } = this.state;
    this.clearCharger();
    this.uniforms.flowOn.value = charging ? 1 : 0;
    const kind = show ? CHARGERS[charger] : undefined;
    if (kind) this.addCharger(kind, plugged);
    this.ports.forEach((port) => {
      if (!port) return;
      port.cables = this.cables ?? [];
      port.setState(Boolean(kind && plugged), {
        type: kind?.connector ?? 'wall',
        color: kind?.color,
        instant: first || this.calm,
      });
    });
    this.view = kind ? 'charging' : 'parked';
    if (first) this.touched = false;
    if (!this.touched || first) this.fly(first);
    this.renderer.shadowMap.needsUpdate = true;
    this.dirty = true;
  }

  addCharger(kind, plugged) {
    const { group, cableStart } = kind.build();
    const stand = new THREE.Group();
    stand.position.set(...CHARGER_POSITION);
    stand.rotation.y = CHARGER_TURN;
    stand.add(group);
    if (kind.wall) {
      const wall = new THREE.Mesh(
        prism(roundedRect(0.6, 0, 1.75, 0.03), -0.1, -0.001, 0.008),
        new THREE.MeshStandardMaterial({ color: 0x55565b, roughness: 0.9 }),
      );
      wall.castShadow = wall.receiveShadow = true;
      stand.add(wall);
    }
    stand.updateMatrixWorld(true);
    this.charger = new THREE.Group();
    this.charger.add(stand);
    this.cables = [];
    if (plugged) {
      this.car.updateMatrixWorld(true);
      const model = this.car.getObjectByName('car_model');
      const [end, ahead] = this.ports[0]
        .cableEnd(kind.connector)
        .map((p) => model.localToWorld(new THREE.Vector3(...p)));
      const start = cableStart.map((p) => stand.localToWorld(new THREE.Vector3(...p)));
      const cable = this.buildCable(start, end, ahead.sub(end).normalize(), kind);
      this.charger.add(cable);
      this.cables.push(cable);
    }
    this.world.add(this.charger);
    this.chargerMirror = this.charger.clone(true);
    this.chargerMirror.traverse((node) => (node.castShadow = node.receiveShadow = false));
    this.mirror.add(this.chargerMirror);
    if (plugged) this.cables.push(this.chargerMirror.children.at(-1));
  }

  /* leaves the charger, lies on the floor in a loose bend and climbs to the connector */
  buildCable(start, end, direction, kind) {
    const radius = kind.connector.startsWith('super') ? 0.0184 : 0.0118;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const last = start.at(-1);
    const out = V(direction.x, 0, direction.z).normalize();
    const drop = [0.05, 0.14, 0.25].map((s, i) =>
      end
        .clone()
        .addScaledVector(direction, s * 0.8)
        .setY(end.y + direction.y * s - [0.0, 0.035, 0.12][i]),
    );
    const foot = end.clone().addScaledVector(out, 0.36);
    const floor = V(foot.x + 0.3, radius, foot.z + 0.16);
    const middle = last.clone().lerp(floor, 0.5).setY(radius);
    middle.z += 0.24;
    const near = last.clone().lerp(middle, 0.45).setY(radius);
    near.z += 0.06;
    const curve = new THREE.CatmullRomCurve3(
      [...start, near, middle, floor, V(foot.x, end.y * 0.5, foot.z), ...drop.reverse(), end],
      false,
      'centripetal',
    );
    this.uniforms.flowLength.value = curve.getLength();
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 200, radius, 12),
      flowMaterial(kind.cable ?? 0x0d0e10, kind.color, this.uniforms),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  clearCharger() {
    if (this.charger) {
      this.charger.removeFromParent();
      this.chargerMirror.removeFromParent();
      disposeTree(this.charger);
    }
    this.charger = this.chargerMirror = this.cables = undefined;
  }

  /* camera position that keeps the subject inside the frame at any card shape */
  frame() {
    const { from, at, size } = VIEWS[this.view ?? 'parked'];
    const target = new THREE.Vector3(...at);
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const distance = Math.max(size[0] / 2 / (half * this.camera.aspect), size[1] / 2 / half) + 0.9;
    const position = new THREE.Vector3(...from).sub(target).setLength(distance).add(target);
    return { position, target };
  }

  fly(instant = false) {
    const { position, target } = this.frame();
    if (instant || this.calm) {
      this.flight = null;
      this.camera.position.copy(position);
      this.controls.target.copy(target);
    } else {
      this.flight = {
        position,
        target,
        p0: this.camera.position.clone(),
        t0: this.controls.target.clone(),
        t: 0,
      };
    }
    this.dirty = true;
  }

  resize(width, height) {
    if (!width || !height || this.disposed) return;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    if (!this.touched) this.fly(true);
    this.dirty = true;
    this.renderer.shadowMap.needsUpdate = true;
  }

  setVisible(visible) {
    this.visible = visible;
    this.loop();
  }

  loop() {
    const run = this.visible && !this.disposed;
    if (run === this.running) return;
    this.running = run;
    this.last = undefined;
    this.renderer.setAnimationLoop(run ? (now) => this.tick(now) : null);
  }

  tick(now) {
    const dt = Math.min(0.1, (now - (this.last ?? now)) / 1000);
    this.last = now;
    if (!this.ready) return;
    if (this.flight) {
      const f = this.flight;
      f.t = Math.min(1, f.t + dt / 1.1);
      const e = f.t * f.t * (3 - 2 * f.t);
      this.camera.position.lerpVectors(f.p0, f.position, e);
      this.controls.target.lerpVectors(f.t0, f.target, e);
      if (f.t === 1) this.flight = null;
      this.dirty = true;
    }
    this.controls.update();
    let moving = false;
    for (const port of this.ports) moving = port?.step(dt) || moving;
    if (moving) this.renderer.shadowMap.needsUpdate = this.dirty = true;
    if (this.state.charging && this.charger && !this.calm) {
      this.uniforms.flowTime.value = (this.uniforms.flowTime.value + dt) % 1000;
      this.dirty = true;
    }
    // Nothing moved: skip the frame and let the device rest.
    if (!this.dirty) return;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    this.loop();
    this.clearCharger();
    this.controls.dispose();
    this.renderer.domElement.removeEventListener('dblclick', this.goHome);
    // The loaded model is shared between cards: free its copy in this renderer, keep it in memory.
    disposeTree(this.scene);
    this.environment.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

function disposeTree(root) {
  root.traverse((node) => {
    if (node.isLight) node.shadow?.dispose?.();
    node.geometry?.dispose();
    for (const material of [node.material].flat()) {
      if (!material) continue;
      material.map?.dispose();
      material.dispose();
    }
  });
}
