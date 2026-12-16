import * as THREE from 'three';
import { ActiveRoute, RouteStationInstance } from '../data/taipeiMetroData';
import {
  DEPOT_LEAD_METERS,
  getOppositeTrackLateralOffset,
  sampleTrackAt,
  TrackGeometryProfile,
  TrainSimState,
} from '../sim/trainPhysics';
import { metroAudio } from '../audio/metroAudio';
import {
  ApgDoorBay,
  DetailedNpcRig,
  DriverPlatformMonitorRig,
  StaffSecurityGateRig,
  buildDetailedNpcMesh,
  buildDriverMonitorAndIndicatorPanel,
  buildDepotFacilityGroup,
  createApgDoorTexture,
  createApgFixedTexture,
  createApgPillarTexture,
  createUnderPlatformExhaustTexture,
  createWaitingLineTexture,
} from './StationApgRig';

// Reusable module-level math objects (Zero GC inside render loop)
const _pos = new THREE.Vector3();
const _ahead = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _forward = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _skyBg = new THREE.Color(0x38bdf8);
const _tunnelBg = new THREE.Color(0x090d14);
const _currentBg = new THREE.Color(0x090d14);
const _darkTunnel = new THREE.Color(0x1c222e);
const _approachGray = new THREE.Color(0xb4bcc8);
const _lampOffColor = new THREE.Color(0x451212);
const _lampOnColor = new THREE.Color(0xef4444);

// Sliding window constants: renders only ~560m corridor around train for locked 60fps
const SEG_STEP = 8;
const WINDOW_SLOTS = 72; // 72 * 8m = 576m visible corridor (-64m behind to +512m ahead)
const SLEEPER_STEP = 2;
const SLEEPER_SLOTS = 260; // 520m sleepers

interface StationPassenger {
  mesh: THREE.Group;
  role: 'board' | 'alight';
  doorZ: number;
  sideSign: number;
  queueOffsetZ: number;
  waitX: number;
  exitX: number;
  exitZ: number;
  phaseOffset: number;
}

interface StationSceneRig {
  station: RouteStationInstance;
  group: THREE.Group;
  isApg: boolean;
  psdLeftLeaves: THREE.Mesh[];
  psdRightLeaves: THREE.Mesh[];
  redLampMaterial: THREE.MeshBasicMaterial;
  amberLampMaterial: THREE.MeshBasicMaterial;
  monitorRig?: DriverPlatformMonitorRig;
  gateRig?: StaffSecurityGateRig;
  oppMonitorRig?: DriverPlatformMonitorRig;
  oppLeftLeaves: THREE.Mesh[];
  oppRightLeaves: THREE.Mesh[];
  detailedNpcs: DetailedNpcRig[];
  passengers: StationPassenger[];
  passengerCycleTime: number;
  cam01Pos: THREE.Vector3;
  cam01Target: THREE.Vector3;
  cam02Pos: THREE.Vector3;
  cam02Target: THREE.Vector3;
}

export interface WorldCallbacks {
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createStationSignTexture(
  station: RouteStationInstance,
  lineColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = lineColor;
  ctx.fillRect(0, 0, 512, 16);

  ctx.fillStyle = lineColor;
  ctx.fillRect(24, 38, 96, 52);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(station.code, 72, 65);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 40px "Noto Sans TC", sans-serif';
  ctx.fillText(station.nameZh, 138, 60);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(station.nameEn, 138, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStopMarkerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 112, 112);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('6', 64, 52);
  ctx.font = '700 22px sans-serif';
  ctx.fillText('停車標', 64, 100);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBuildingFacadeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, 128, 256);

  ctx.fillStyle = '#334155';
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillRect(12 + col * 28, 14 + row * 24, 18, 14);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * 1:1 Taipei Metro PSD Sliding Door Leaf Texture:
 * Crystal-clear transparent glass center, brushed metallic perimeter trim,
 * black center anti-pinch rubber gasket, and iconic horizontal safety stripe band.
 */
function createPsdDoorGlassTexture(lineColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Clear transparent glass base with ultra-subtle cool glass tint
  ctx.clearRect(0, 0, 256, 512);
  ctx.fillStyle = 'rgba(205, 232, 255, 0.16)';
  ctx.fillRect(14, 18, 228, 476);

  // Subtle diagonal glass sheen highlight (no glare)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.moveTo(24, 36);
  ctx.lineTo(110, 36);
  ctx.lineTo(44, 470);
  ctx.lineTo(24, 470);
  ctx.closePath();
  ctx.fill();

  // Stainless aluminum top/bottom & side frame borders
  ctx.fillStyle = 'rgba(148, 163, 184, 0.92)';
  ctx.fillRect(0, 0, 256, 18); // top rail
  ctx.fillRect(0, 492, 256, 20); // bottom kick rail
  ctx.fillRect(0, 0, 12, 512); // outer stile
  ctx.fillRect(244, 0, 12, 512); // center stile

  // Black rubber anti-pinch edge gasket
  ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
  ctx.fillRect(246, 18, 10, 474);

  // Iconic Taipei Metro waist-height safety warning strip across transparent glass
  ctx.fillStyle = lineColor;
  ctx.fillRect(12, 266, 232, 10);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.92)';
  for (let x = 22; x < 236; x += 26) {
    ctx.fillRect(x, 282, 16, 6);
  }

  // Small door warning square emblem ("請勿倚靠")
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(184, 218, 40, 34);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(188, 222, 32, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 1:1 Taipei Metro PSD Fixed Side Glass Panel Texture */
function createPsdFixedGlassTexture(lineColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 512);
  ctx.fillStyle = 'rgba(205, 232, 255, 0.14)';
  ctx.fillRect(8, 16, 496, 480);

  // Top & bottom stainless framing rails
  ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillRect(0, 494, 512, 18);

  // Waist-level line color band + white safety dots
  ctx.fillStyle = lineColor;
  ctx.fillRect(0, 266, 512, 8);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  for (let x = 24; x < 492; x += 40) {
    ctx.beginPath();
    ctx.arc(x, 286, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 1:1 Taipei Metro PSD Overhead Header Fascia with Line Color Band & Gate Numbers */
function createPsdHeaderTexture(lineColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  // Brushed dark aluminum header body
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, 512, 96);

  // Route color accent ribbon along bottom of header
  ctx.fillStyle = lineColor;
  ctx.fillRect(0, 68, 512, 28);

  // Gate indicator markers
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('← 候車區 Waiting Area →', 256, 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 瓷磚地板紋理 (帶有細緻光澤、反光拼縫、大理石紋理)
 */
function createPorcelainTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // 頂級象牙白亮面拋光石英磚底色
  ctx.fillStyle = '#E8EDF4';
  ctx.fillRect(0, 0, 512, 512);

  // 柔和微反光大理石石紋結晶
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let i = 0; i < 280; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 512;
    const rw = 2 + Math.random() * 16;
    const rh = 1 + Math.random() * 7;
    ctx.fillRect(rx, ry, rw, rh);
  }
  ctx.fillStyle = 'rgba(180, 195, 214, 0.25)';
  for (let i = 0; i < 150; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 512;
    ctx.fillRect(rx, ry, 3 + Math.random() * 8, 2);
  }

  // 精緻磁磚十字拼縫 (4x4 格磚塊，米灰勾縫)
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // 磚縫微深陰影線
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i + 1, 0);
    ctx.lineTo(i + 1, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i + 1);
    ctx.lineTo(512, i + 1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 28);
  return tex;
}

/** 手扶梯防滑金屬踏階紋理 (斜向防滑紋與黃色警示邊界) */
function createEscalatorStepTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 128, 256);

  // 金屬條紋踏階
  for (let y = 0; y < 256; y += 16) {
    // 黃色警示踏邊
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(2, y, 124, 2.5);
    // 深灰金屬凹槽
    ctx.fillStyle = '#475569';
    ctx.fillRect(4, y + 2.5, 120, 11);
    ctx.fillStyle = '#1E293B';
    for (let x = 6; x < 122; x += 4) {
      ctx.fillRect(x, y + 2.5, 1.5, 11);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 4);
  return tex;
}

export interface NpcTrainRig {
  group: THREE.Group;
  s: number;
  speedKmh: number;
  dwellTimer: number;
  direction: 1 | -1;
  doorsState: 'CLOSED' | 'OPENING' | 'OPEN' | 'CLOSING';
  doorProgress: number;
  doorLeaves: THREE.Mesh[];
  doorBaseZ: number[];
}

export class MetroWorld3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private cam01: THREE.PerspectiveCamera;
  private cam02: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private disposables: { dispose: () => void }[] = [];
  private routeGroup: THREE.Group;
  private stationRigs: StationSceneRig[] = [];

  // Sliding-Window InstancedMeshes (Zero lag, fixed low triangle count)
  private slabInst!: THREE.InstancedMesh;
  private leftRailInst!: THREE.InstancedMesh;
  private rightRailInst!: THREE.InstancedMesh;
  private thirdRailInst!: THREE.InstancedMesh;
  private oppSlabInst!: THREE.InstancedMesh;
  private oppLeftRailInst!: THREE.InstancedMesh;
  private oppRightRailInst!: THREE.InstancedMesh;
  private sleepersInst!: THREE.InstancedMesh;
  private boreInst!: THREE.InstancedMesh;
  private ribInst!: THREE.InstancedMesh;
  private rackLInst!: THREE.InstancedMesh;
  private rackRInst!: THREE.InstancedMesh;
  private lightInst!: THREE.InstancedMesh;
  private viaInst!: THREE.InstancedMesh;
  private paraLInst!: THREE.InstancedMesh;
  private paraRInst!: THREE.InstancedMesh;
  private colInst!: THREE.InstancedMesh;
  private grassInst!: THREE.InstancedMesh;
  private trunkInst!: THREE.InstancedMesh;
  private crownInst!: THREE.InstancedMesh;
  private bldgInst!: THREE.InstancedMesh;

  private lastWindowBaseIdx = -99999;
  private lastSleeperBaseIdx = -99999;

  // Cab & Train meshes
  private cabRig: THREE.Group;
  private wiperLeft!: THREE.Mesh;
  private wiperRight!: THREE.Mesh;
  private trainBodyGroup!: THREE.Group;
  private trainDoorLeaves: THREE.Mesh[] = [];
  private trainStainlessMat!: THREE.MeshLambertMaterial;
  private trainDoorMat!: THREE.MeshLambertMaterial;
  private trainStripeMat!: THREE.MeshLambertMaterial;
  private headlightPoint!: THREE.PointLight;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private npcTrains: NpcTrainRig[] = [];

  // CCTV Canvases
  private cam01Canvas: HTMLCanvasElement | null = null;
  private cam02Canvas: HTMLCanvasElement | null = null;
  private cctvCounter = 0;

  // Realistic Elevated Sky System
  private skyGroup!: THREE.Group;
  private skyCloudTex!: THREE.CanvasTexture;
  private celestialFish: Array<{ group: THREE.Group; tail: THREE.Mesh; seed: number; speed: number; radius: number; baseY: number }> = [];
  private godRayMeshes: THREE.Mesh[] = [];

  private profile!: TrackGeometryProfile;
  private route!: ActiveRoute;
  private disposed = false;
  private wiperPhase = 0;
  private cabRoll = 0;
  private prevYaw = 0;
  private cabLookYaw = 0;
  private cabLookPitch = 0;
  private isInspectingPlatform = false;
  private platformWalkProgress = 0;
  private staffGateUnlocked = false;
  private cameraViewMode: 'cab' | 'chase' | 'platform' = 'cab';
  private stepOutAnimProgress = 0; // 0 (inside cab) to 1 (walking on platform)
  private currentDockedRig: StationSceneRig | null = null;
  private depotFacilityGroup: THREE.Group | null = null;
  private doorLatchPlayed = false;
  private cabPitchKick = 0;

  constructor(container: HTMLElement, callbacks?: WorldCallbacks) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5)
    );
    this.renderer.shadowMap.enabled = false;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      callbacks?.onContextLost?.();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      callbacks?.onContextRestored?.();
    });

    this.scene = new THREE.Scene();
    // IRONCLAD RULE: Never use scene.fog!
    this.scene.fog = null;
    this.scene.background = _tunnelBg.clone();

    // IRONCLAD RULE: 42° normal driver forward FOV, 0.05 near plane avoids cab mesh clipping
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 520);
    this.cam01 = new THREE.PerspectiveCamera(44, 240 / 150, 0.2, 140);
    this.cam02 = new THREE.PerspectiveCamera(44, 240 / 150, 0.2, 140);

    // Balanced lighting — zero glare, zero double-moon spotlight artifacts
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.05);
    this.sunLight.position.set(40, 80, 30);
    this.scene.add(this.sunLight);

    // Soft natural headlight ahead of cab
    this.headlightPoint = new THREE.PointLight(0xfff7e6, 2.0, 52, 1.6);
    this.scene.add(this.headlightPoint);

    this.routeGroup = new THREE.Group();
    this.scene.add(this.routeGroup);

    this.cabRig = this.buildCabInterior();
    this.scene.add(this.cabRig);

    this.trainBodyGroup = this.buildTrainExterior();
    this.scene.add(this.trainBodyGroup);

    this.initRealisticSkySystem();

    window.addEventListener('resize', this.handleResize);
  }

  private initRealisticSkySystem(): void {
    this.skyGroup = new THREE.Group();
    this.skyGroup.visible = false;
    this.scene.add(this.skyGroup);

    // 1. Procedural High-Altitude Dispersed Cloud Canvas Texture (realistic feathered cirrus & altocumulus, non-cartoon)
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = 512;
    cloudCanvas.height = 512;
    const cctx = cloudCanvas.getContext('2d')!;
    cctx.clearRect(0, 0, 512, 512);

    // Render multi-octave feathered wisps and dispersed organic filaments
    for (let i = 0; i < 54; i++) {
      const cx = (i * 79 + 17) % 512;
      const cy = (i * 103 + 31) % 512;
      const radX = 38 + ((i * 23) % 64);
      const radY = 16 + ((i * 13) % 28);
      const angle = (i * 0.45) % Math.PI;

      const grad = cctx.createRadialGradient(cx, cy, 0, cx, cy, radX);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
      grad.addColorStop(0.35, 'rgba(240, 248, 255, 0.25)');
      grad.addColorStop(0.7, 'rgba(224, 242, 254, 0.10)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      cctx.save();
      cctx.translate(cx, cy);
      cctx.rotate(angle);
      cctx.scale(1, radY / radX);
      cctx.fillStyle = grad;
      cctx.beginPath();
      cctx.arc(0, 0, radX, 0, Math.PI * 2);
      cctx.fill();
      cctx.restore();
    }

    this.skyCloudTex = new THREE.CanvasTexture(cloudCanvas);
    this.skyCloudTex.wrapS = THREE.RepeatWrapping;
    this.skyCloudTex.wrapT = THREE.RepeatWrapping;
    this.skyCloudTex.repeat.set(3.5, 3.5);

    // 2. High-Altitude Dispersed Cloud Planes (Layered at y = 140 and y = 175)
    const cloudGeoA = new THREE.PlaneGeometry(560, 560);
    cloudGeoA.rotateX(-Math.PI / 2);
    const cloudMatA = new THREE.MeshBasicMaterial({
      map: this.skyCloudTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const cloudPlaneA = new THREE.Mesh(cloudGeoA, cloudMatA);
    cloudPlaneA.position.set(0, 140, 0);
    this.skyGroup.add(cloudPlaneA);

    const cloudGeoB = new THREE.PlaneGeometry(490, 490);
    cloudGeoB.rotateX(-Math.PI / 2);
    const cloudMatB = new THREE.MeshBasicMaterial({
      map: this.skyCloudTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const cloudPlaneB = new THREE.Mesh(cloudGeoB, cloudMatB);
    cloudPlaneB.position.set(0, 175, 0);
    cloudPlaneB.rotation.y = 0.85;
    this.skyGroup.add(cloudPlaneB);

    // 3. Volumetric Sun God Rays (光灑下來的感覺 - Crepuscular Sunbeams)
    const rayMat = new THREE.MeshBasicMaterial({
      color: 0xFFFBEB,
      transparent: true,
      opacity: 0.20,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const rayGeo = new THREE.ConeGeometry(24, 185, 8, 1, true);
    rayGeo.rotateX(Math.PI); // Point down
    for (let r = 0; r < 7; r++) {
      const ray = new THREE.Mesh(rayGeo, rayMat);
      const ang = (r / 7) * Math.PI * 2 + 0.35;
      ray.position.set(
        Math.cos(ang) * 45 + 30,
        140,
        Math.sin(ang) * 45 + 20
      );
      ray.rotation.z = 0.38;
      ray.rotation.x = -0.22;
      ray.scale.set(0.6 + (r % 3) * 0.3, 1.0, 0.4 + (r % 2) * 0.3);
      this.skyGroup.add(ray);
      this.godRayMeshes.push(ray);
    }

    // 4. Majestic Celestial Sky Fish (要有魚 - Soaring through the clouds and sun rays)
    const fishBodyGeo = new THREE.ConeGeometry(1.35, 7.2, 8);
    fishBodyGeo.rotateX(Math.PI / 2);
    const fishTailGeo = new THREE.PlaneGeometry(2.2, 2.7);
    const fishFinGeo = new THREE.PlaneGeometry(1.5, 0.75);
    const fishMat = new THREE.MeshStandardMaterial({
      color: 0xBAE6FD,
      emissive: 0x1E3A8A,
      emissiveIntensity: 0.45,
      metalness: 0.4,
      roughness: 0.15,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });

    for (let f = 0; f < 6; f++) {
      const fGroup = new THREE.Group();
      const body = new THREE.Mesh(fishBodyGeo, fishMat);
      fGroup.add(body);

      // Undulating tail fin
      const tail = new THREE.Mesh(fishTailGeo, fishMat);
      tail.position.set(0, 0, -3.7);
      fGroup.add(tail);

      // Pectoral fins
      const finL = new THREE.Mesh(fishFinGeo, fishMat);
      finL.position.set(-1.15, -0.2, 0.5);
      finL.rotation.y = 0.4;
      fGroup.add(finL);

      const finR = new THREE.Mesh(fishFinGeo, fishMat);
      finR.position.set(1.15, -0.2, 0.5);
      finR.rotation.y = -0.4;
      fGroup.add(finR);

      // Random flight altitude and orbits
      const baseY = 95 + f * 9;
      const radius = 62 + f * 14;
      const speed = 0.14 + (f * 0.035);
      const seed = f * 1.08;

      fGroup.position.set(Math.cos(seed) * radius, baseY, Math.sin(seed) * radius);
      this.skyGroup.add(fGroup);

      this.celestialFish.push({
        group: fGroup,
        tail,
        seed,
        speed,
        radius,
        baseY,
      });
    }

    this.disposables.push(
      this.skyCloudTex, cloudGeoA, cloudMatA, cloudGeoB, cloudMatB,
      rayGeo, rayMat, fishBodyGeo, fishTailGeo, fishFinGeo, fishMat
    );
  }

  public setCctvCanvases(
    cam01: HTMLCanvasElement | null,
    cam02: HTMLCanvasElement | null
  ): void {
    this.cam01Canvas = cam01;
    this.cam02Canvas = cam02;
  }

  public setTrainCustomColors(bodyHex: string, doorHex: string, accentHex?: string): void {
    if (this.trainStainlessMat) {
      this.trainStainlessMat.color.set(bodyHex);
    }
    if (this.trainDoorMat) {
      this.trainDoorMat.color.set(doorHex);
    }
    if (this.trainStripeMat && accentHex) {
      this.trainStripeMat.color.set(accentHex);
    }
  }

  public setCabLookAngles(yaw: number, pitch: number): void {
    this.cabLookYaw = THREE.MathUtils.clamp(yaw, -1.45, 1.45);
    this.cabLookPitch = THREE.MathUtils.clamp(pitch, -0.65, 0.65);
  }

  public resetCabLook(): void {
    this.cabLookYaw = 0;
    this.cabLookPitch = 0;
  }

  public setCameraViewMode(mode: 'cab' | 'chase' | 'platform'): void {
    this.cameraViewMode = mode;
    if (mode === 'platform') {
      this.isInspectingPlatform = true;
    } else {
      this.isInspectingPlatform = false;
    }
  }

  public getCameraViewMode(): 'cab' | 'chase' | 'platform' {
    return this.cameraViewMode;
  }

  public setPlatformWalkState(
    isInspecting: boolean,
    walkProgress: number,
    staffGateUnlocked: boolean
  ): void {
    this.isInspectingPlatform = isInspecting;
    this.platformWalkProgress = walkProgress;
    this.staffGateUnlocked = staffGateUnlocked;
    if (isInspecting && this.cameraViewMode !== 'platform') {
      this.cameraViewMode = 'platform';
    } else if (!isInspecting && this.cameraViewMode === 'platform') {
      this.cameraViewMode = 'cab';
    }
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private buildCabInterior(): THREE.Group {
    const group = new THREE.Group();
    const frameMat = new THREE.MeshLambertMaterial({ color: 0x141923 });
    this.disposables.push(frameMat);

    const pillarGeo = new THREE.BoxGeometry(0.11, 1.8, 0.14);
    this.disposables.push(pillarGeo);

    const leftPillar = new THREE.Mesh(pillarGeo, frameMat);
    leftPillar.position.set(-1.12, 0.2, -1.05);
    leftPillar.rotation.z = -0.06;
    group.add(leftPillar);

    const rightPillar = new THREE.Mesh(pillarGeo, frameMat);
    rightPillar.position.set(1.12, 0.2, -1.05);
    rightPillar.rotation.z = 0.06;
    group.add(rightPillar);

    const topGeo = new THREE.BoxGeometry(2.45, 0.18, 0.2);
    const sillGeo = new THREE.BoxGeometry(2.45, 0.34, 0.45);
    this.disposables.push(topGeo, sillGeo);

    const topBar = new THREE.Mesh(topGeo, frameMat);
    topBar.position.set(0, 0.92, -1.05);
    group.add(topBar);

    const sill = new THREE.Mesh(sillGeo, frameMat);
    sill.position.set(0, -0.78, -0.95);
    group.add(sill);

    const wiperGeo = new THREE.BoxGeometry(0.02, 0.56, 0.02);
    wiperGeo.translate(0, 0.28, 0);
    const wiperMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    this.disposables.push(wiperGeo, wiperMat);

    this.wiperLeft = new THREE.Mesh(wiperGeo, wiperMat);
    this.wiperLeft.position.set(-0.46, -0.62, -1.03);
    this.wiperLeft.rotation.z = 0.55;
    group.add(this.wiperLeft);

    this.wiperRight = new THREE.Mesh(wiperGeo, wiperMat);
    this.wiperRight.position.set(0.46, -0.62, -1.03);
    this.wiperRight.rotation.z = 0.55;
    group.add(this.wiperRight);

    return group;
  }

  private buildTrainExterior(): THREE.Group {
    const group = new THREE.Group();
    const stainlessMat = new THREE.MeshLambertMaterial({ color: 0xdbe2ea });
    const blueStripeMat = new THREE.MeshLambertMaterial({ color: 0x0070bd });
    const darkRoofMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const trainDoorMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
    this.trainStainlessMat = stainlessMat;
    this.trainDoorMat = trainDoorMat;
    this.trainStripeMat = blueStripeMat;
    this.disposables.push(stainlessMat, blueStripeMat, darkRoofMat, trainDoorMat);

    // 12-Car Metro Train (~138m total length)
    const trainLen = 138;
    const bodyGeo = new THREE.BoxGeometry(2.92, 3.15, trainLen);
    const body = new THREE.Mesh(bodyGeo, stainlessMat);
    body.position.set(0, 1.85, trainLen * 0.5);
    group.add(body);

    const roofGeo = new THREE.BoxGeometry(2.75, 0.35, trainLen);
    const roof = new THREE.Mesh(roofGeo, darkRoofMat);
    roof.position.set(0, 3.55, trainLen * 0.5);
    group.add(roof);

    const stripeGeo = new THREE.BoxGeometry(2.96, 0.22, trainLen - 0.2);
    const stripe = new THREE.Mesh(stripeGeo, blueStripeMat);
    stripe.position.set(0, 1.35, trainLen * 0.5);
    group.add(stripe);

    const doorGeo = new THREE.BoxGeometry(0.06, 1.95, 0.85);
    this.disposables.push(bodyGeo, roofGeo, stripeGeo, doorGeo);
    this.trainDoorLeaves = [];

    // 12 Passenger Doorway Bays along the 12-car train
    for (let i = 0; i < 12; i++) {
      const zCenter = 6.0 + i * 11.2;
      for (const side of [-1, 1]) {
        const leafA = new THREE.Mesh(doorGeo, trainDoorMat);
        leafA.position.set(side * 1.47, 1.6, zCenter - 0.44);
        leafA.userData = { baseZ: zCenter - 0.44, dir: -1, side };
        group.add(leafA);
        this.trainDoorLeaves.push(leafA);

        const leafB = new THREE.Mesh(doorGeo, trainDoorMat);
        leafB.position.set(side * 1.47, 1.6, zCenter + 0.44);
        leafB.userData = { baseZ: zCenter + 0.44, dir: 1, side };
        group.add(leafB);
        this.trainDoorLeaves.push(leafB);
      }
    }

    return group;
  }

  private buildNpcTrain(lineColor: string): { group: THREE.Group; doorLeaves: THREE.Mesh[]; doorBaseZ: number[] } {
    const group = new THREE.Group();
    const stainlessMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
    const stripeMat = new THREE.MeshLambertMaterial({ color: lineColor });
    const doorMat = new THREE.MeshLambertMaterial({ color: lineColor });
    const darkRoofMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    this.disposables.push(stainlessMat, stripeMat, doorMat, darkRoofMat, glassMat, headMat, tailMat);

    const npcLen = 88;
    const bodyGeo = new THREE.BoxGeometry(2.9, 3.1, npcLen);
    const body = new THREE.Mesh(bodyGeo, stainlessMat);
    body.position.set(0, 1.85, npcLen * 0.5);
    group.add(body);

    const roofGeo = new THREE.BoxGeometry(2.7, 0.35, npcLen);
    const roof = new THREE.Mesh(roofGeo, darkRoofMat);
    roof.position.set(0, 3.55, npcLen * 0.5);
    group.add(roof);

    const stripeGeo = new THREE.BoxGeometry(2.94, 0.24, npcLen - 0.2);
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.position.set(0, 1.35, npcLen * 0.5);
    group.add(stripe);

    // Front windshield
    const windGeo = new THREE.BoxGeometry(2.4, 1.2, 0.1);
    const wind = new THREE.Mesh(windGeo, glassMat);
    wind.position.set(0, 2.2, -0.05);
    group.add(wind);

    // Glowing headlights
    const lampGeo = new THREE.BoxGeometry(0.35, 0.18, 0.1);
    const headL = new THREE.Mesh(lampGeo, headMat);
    headL.position.set(-0.85, 1.1, -0.06);
    group.add(headL);

    const headR = new THREE.Mesh(lampGeo, headMat);
    headR.position.set(0.85, 1.1, -0.06);
    group.add(headR);

    // Red taillights on rear
    const tailL = new THREE.Mesh(lampGeo, tailMat);
    tailL.position.set(-0.85, 1.1, npcLen + 0.06);
    group.add(tailL);

    const tailR = new THREE.Mesh(lampGeo, tailMat);
    tailR.position.set(0.85, 1.1, npcLen + 0.06);
    group.add(tailR);

    // Sliding Door Leaves on the platform-facing side
    const doorLeaves: THREE.Mesh[] = [];
    const doorBaseZ: number[] = [];
    const doorGeo = new THREE.BoxGeometry(0.08, 1.9, 0.75);
    this.disposables.push(doorGeo);

    for (const bz of [12, 28, 44, 60, 76]) {
      const leafL = new THREE.Mesh(doorGeo, doorMat);
      leafL.position.set(1.47, 1.45, bz - 0.4);
      group.add(leafL);
      doorLeaves.push(leafL);
      doorBaseZ.push(bz - 0.4);

      const leafR = new THREE.Mesh(doorGeo, doorMat);
      leafR.position.set(1.47, 1.45, bz + 0.4);
      group.add(leafR);
      doorLeaves.push(leafR);
      doorBaseZ.push(bz + 0.4);
    }

    this.disposables.push(bodyGeo, roofGeo, stripeGeo, windGeo, lampGeo);
    return { group, doorLeaves, doorBaseZ };
  }

  public loadRoute(route: ActiveRoute, profile: TrackGeometryProfile): void {
    this.route = route;
    this.profile = profile;
    this.clearRouteObjects();
    this.stationRigs = [];
    this.lastWindowBaseIdx = -99999;
    this.lastSleeperBaseIdx = -99999;

    // 1. Sliding-Window Track, Tunnel & Elevated InstancedMeshes (Fixed ~72 slots = ultra-high FPS!)
    const slabGeo = new THREE.BoxGeometry(3.5, 0.25, SEG_STEP + 0.2);
    const slabMat = new THREE.MeshLambertMaterial({ color: 0x1e2430 });
    const railGeo = new THREE.BoxGeometry(0.11, 0.14, SEG_STEP + 0.25);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.65,
      roughness: 0.35,
    });
    const thirdRailGeo = new THREE.BoxGeometry(0.16, 0.18, SEG_STEP + 0.25);
    const thirdRailMat = new THREE.MeshLambertMaterial({ color: 0xeab308 });
    const sleeperGeo = new THREE.BoxGeometry(2.2, 0.12, 0.28);
    const sleeperMat = new THREE.MeshLambertMaterial({ color: 0x475569 });

    const boreGeo = new THREE.CylinderGeometry(3.45, 3.45, SEG_STEP + 0.2, 14, 1, true);
    boreGeo.rotateX(Math.PI / 2);
    const boreMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      side: THREE.BackSide,
    });
    const ribGeo = new THREE.TorusGeometry(3.32, 0.14, 5, 14);
    const ribMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const rackGeo = new THREE.BoxGeometry(0.22, 0.55, SEG_STEP + 0.1);
    const rackMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const lightStripGeo = new THREE.BoxGeometry(0.12, 0.12, 2.2);
    const lightStripMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

    const viaductGeo = new THREE.BoxGeometry(5.4, 0.9, SEG_STEP + 0.2);
    const viaductMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
    const parapetGeo = new THREE.BoxGeometry(0.28, 1.05, SEG_STEP + 0.2);
    const parapetMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
    const colGeo = new THREE.CylinderGeometry(0.9, 1.05, 14.5, 8);
    const colMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
    const grassGeo = new THREE.PlaneGeometry(240, 120);
    grassGeo.rotateX(-Math.PI / 2);
    const grassMat = new THREE.MeshLambertMaterial({ color: 0x22c55e });
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.38, 4.2, 6);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
    const crownGeo = new THREE.DodecahedronGeometry(2.3, 0);
    const crownMat = new THREE.MeshLambertMaterial({ color: 0x16a34a });

    const bldgTex = createBuildingFacadeTexture();
    const bldgGeo = new THREE.BoxGeometry(1, 1, 1);
    const bldgMat = new THREE.MeshLambertMaterial({ map: bldgTex, color: 0xffffff });

    this.disposables.push(
      slabGeo, slabMat, railGeo, railMat, thirdRailGeo, thirdRailMat,
      sleeperGeo, sleeperMat, boreGeo, boreMat, ribGeo, ribMat,
      rackGeo, rackMat, lightStripGeo, lightStripMat,
      viaductGeo, viaductMat, parapetGeo, parapetMat, colGeo, colMat,
      grassGeo, grassMat, trunkGeo, trunkMat, crownGeo, crownMat,
      bldgTex, bldgGeo, bldgMat
    );

    const makeInst = (g: THREE.BufferGeometry, m: THREE.Material, count: number) => {
      const inst = new THREE.InstancedMesh(g, m, count);
      inst.frustumCulled = false; // Sliding window updates dynamically
      this.routeGroup.add(inst);
      return inst;
    };

    this.slabInst = makeInst(slabGeo, slabMat, WINDOW_SLOTS);
    this.leftRailInst = makeInst(railGeo, railMat, WINDOW_SLOTS);
    this.rightRailInst = makeInst(railGeo, railMat, WINDOW_SLOTS);
    this.thirdRailInst = makeInst(thirdRailGeo, thirdRailMat, WINDOW_SLOTS);
    this.oppSlabInst = makeInst(slabGeo, slabMat, WINDOW_SLOTS);
    this.oppLeftRailInst = makeInst(railGeo, railMat, WINDOW_SLOTS);
    this.oppRightRailInst = makeInst(railGeo, railMat, WINDOW_SLOTS);
    this.sleepersInst = makeInst(sleeperGeo, sleeperMat, SLEEPER_SLOTS);
    this.boreInst = makeInst(boreGeo, boreMat, WINDOW_SLOTS);
    this.ribInst = makeInst(ribGeo, ribMat, WINDOW_SLOTS);
    this.rackLInst = makeInst(rackGeo, rackMat, WINDOW_SLOTS);
    this.rackRInst = makeInst(rackGeo, rackMat, WINDOW_SLOTS);
    this.lightInst = makeInst(lightStripGeo, lightStripMat, WINDOW_SLOTS);
    this.viaInst = makeInst(viaductGeo, viaductMat, WINDOW_SLOTS);
    this.paraLInst = makeInst(parapetGeo, parapetMat, WINDOW_SLOTS);
    this.paraRInst = makeInst(parapetGeo, parapetMat, WINDOW_SLOTS);
    this.colInst = makeInst(colGeo, colMat, WINDOW_SLOTS);
    this.grassInst = makeInst(grassGeo, grassMat, 12);
    this.trunkInst = makeInst(trunkGeo, trunkMat, WINDOW_SLOTS);
    this.crownInst = makeInst(crownGeo, crownMat, WINDOW_SLOTS);
    this.bldgInst = makeInst(bldgGeo, bldgMat, WINDOW_SLOTS);

    // Pre-allocate instanceColor buffers
    for (let i = 0; i < WINDOW_SLOTS; i++) {
      this.boreInst.setColorAt(i, _darkTunnel);
      this.bldgInst.setColorAt(i, _colorB.setHex(0xe2e8f0));
    }
    if (this.boreInst.instanceColor) this.boreInst.instanceColor.needsUpdate = true;
    if (this.bldgInst.instanceColor) this.bldgInst.instanceColor.needsUpdate = true;

    // 2. Tunnel Portals at underground <-> elevated climb transitions
    let prevTunnel: boolean | null = null;
    const portalMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
    const portalPillarGeo = new THREE.BoxGeometry(1.1, 5.4, 3.2);
    const portalLintelGeo = new THREE.BoxGeometry(7.8, 1.3, 3.2);
    this.disposables.push(portalMat, portalPillarGeo, portalLintelGeo);

    for (let s = 0; s < profile.totalLength - 8; s += 8) {
      const pt = sampleTrackAt(profile, s + 4);
      const isTunnel = pt.elevatedFactor < 0.28;
      if (prevTunnel !== null && prevTunnel !== isTunnel) {
        const portalGroup = new THREE.Group();
        portalGroup.position.set(pt.x, pt.y + 2.6, pt.z);
        portalGroup.rotation.y = -pt.yaw;
        const pL = new THREE.Mesh(portalPillarGeo, portalMat);
        pL.position.set(-3.35, -0.2, 0);
        const pR = new THREE.Mesh(portalPillarGeo, portalMat);
        pR.position.set(3.35, -0.2, 0);
        const lintel = new THREE.Mesh(portalLintelGeo, portalMat);
        lintel.position.set(0, 2.35, 0);
        portalGroup.add(pL, pR, lintel);
        this.routeGroup.add(portalGroup);
      }
      prevTunnel = isTunnel;
    }

    // 0. Build 3D Maintenance Depot Garage facility (at s = -260 to -140)
    this.depotFacilityGroup = buildDepotFacilityGroup(this.disposables);
    this.routeGroup.add(this.depotFacilityGroup);

    // 3. Build 1:1 Taipei Metro Stations & Transparent Glass PSDs / APGs
    const stopTex = createStopMarkerTexture();
    const psdDoorTex = createPsdDoorGlassTexture(route.psdFrameColor);
    const psdFixedTex = createPsdFixedGlassTexture(route.psdFrameColor);
    const psdHeaderTex = createPsdHeaderTexture(route.psdFrameColor);
    const apgDoorTexL = createApgDoorTexture('left');
    const apgDoorTexR = createApgDoorTexture('right');
    const apgFixedTex = createApgFixedTexture(route.lineColor);
    const underExhaustTex = createUnderPlatformExhaustTexture();
    const waitingLineTex = createWaitingLineTexture();
    this.disposables.push(
      stopTex,
      psdDoorTex,
      psdFixedTex,
      psdHeaderTex,
      apgDoorTexL,
      apgDoorTexR,
      apgFixedTex,
      underExhaustTex,
      waitingLineTex
    );

    for (const st of route.stations) {
      const rig = this.buildStationRig(
        st,
        route,
        profile,
        stopTex,
        psdDoorTex,
        psdFixedTex,
        psdHeaderTex,
        apgDoorTexL,
        apgDoorTexR,
        apgFixedTex,
        underExhaustTex,
        waitingLineTex
      );
      rig.group.visible = false; // culled until within 480m
      this.stationRigs.push(rig);
      this.routeGroup.add(rig.group);
    }

    // 4. Autonomous NPC Trains on Opposite Track
    const npc1 = this.buildNpcTrain(route.lineColor);
    const npc2 = this.buildNpcTrain(route.lineColor);
    this.npcTrains = [
      {
        group: npc1.group,
        doorLeaves: npc1.doorLeaves,
        doorBaseZ: npc1.doorBaseZ,
        doorsState: 'CLOSED',
        doorProgress: 0,
        s: route.stations[1]?.stopMeters ?? 450,
        speedKmh: 65,
        dwellTimer: 0,
        direction: -1,
      },
      {
        group: npc2.group,
        doorLeaves: npc2.doorLeaves,
        doorBaseZ: npc2.doorBaseZ,
        doorsState: 'CLOSED',
        doorProgress: 0,
        s: route.stations[Math.min(3, route.stations.length - 1)]?.stopMeters ?? 1500,
        speedKmh: 72,
        dwellTimer: 0,
        direction: -1,
      },
    ];
    this.npcTrains.forEach((t) => this.routeGroup.add(t.group));

    // Initialize sliding window at s = 0
    this.updateSlidingWindow(0);
  }

  private isInsideStationBox(s: number): boolean {
    return this.route.stations.some((st) => Math.abs(s - st.stopMeters) < 95);
  }

  private distToNearestUndergroundStation(s: number): number {
    let best = 9999;
    for (const st of this.route.stations) {
      if (!st.elevated) {
        const d = Math.abs(s - st.stopMeters);
        if (d < best) best = d;
      }
    }
    return best;
  }

  private updateSlidingWindow(positionMeters: number): void {
    const baseIdx = Math.floor(positionMeters / SEG_STEP) - 8; // 64m behind, 512m ahead
    if (baseIdx !== this.lastWindowBaseIdx) {
      this.lastWindowBaseIdx = baseIdx;

      const townColors = [0xfca5a5, 0xfde68a, 0x93c5fd, 0xfdba74, 0x86efac, 0xe2e8f0];
      let grassIdx = 0;

      for (let i = 0; i < WINDOW_SLOTS; i++) {
        const segIdx = baseIdx + i;
        const s = segIdx * SEG_STEP;
        const minS = this.profile.minS ?? -280;
        if (s < minS || s > this.profile.totalLength - 4) {
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          this.slabInst.setMatrixAt(i, _dummy.matrix);
          this.leftRailInst.setMatrixAt(i, _dummy.matrix);
          this.rightRailInst.setMatrixAt(i, _dummy.matrix);
          this.thirdRailInst.setMatrixAt(i, _dummy.matrix);
          this.oppSlabInst.setMatrixAt(i, _dummy.matrix);
          this.oppLeftRailInst.setMatrixAt(i, _dummy.matrix);
          this.oppRightRailInst.setMatrixAt(i, _dummy.matrix);
          this.boreInst.setMatrixAt(i, _dummy.matrix);
          this.ribInst.setMatrixAt(i, _dummy.matrix);
          this.rackLInst.setMatrixAt(i, _dummy.matrix);
          this.rackRInst.setMatrixAt(i, _dummy.matrix);
          this.lightInst.setMatrixAt(i, _dummy.matrix);
          this.viaInst.setMatrixAt(i, _dummy.matrix);
          this.paraLInst.setMatrixAt(i, _dummy.matrix);
          this.paraRInst.setMatrixAt(i, _dummy.matrix);
          this.colInst.setMatrixAt(i, _dummy.matrix);
          this.trunkInst.setMatrixAt(i, _dummy.matrix);
          this.crownInst.setMatrixAt(i, _dummy.matrix);
          this.bldgInst.setMatrixAt(i, _dummy.matrix);
          continue;
        }

        const midS = s + SEG_STEP * 0.5;
        const pt = sampleTrackAt(this.profile, midS);
        const nextPt = sampleTrackAt(this.profile, s + SEG_STEP);
        const prevPt = sampleTrackAt(this.profile, s);
        const pitch = Math.atan2(nextPt.y - prevPt.y, SEG_STEP);
        const cosY = Math.cos(pt.yaw);
        const sinY = Math.sin(pt.yaw);
        const inStation = this.isInsideStationBox(midS);

        // Player Trackbed + Rails + Third Rail
        _dummy.scale.set(1, 1, 1);
        _dummy.position.set(pt.x, pt.y - 0.06, pt.z);
        _dummy.rotation.set(pitch, -pt.yaw, 0, 'YXZ');
        _dummy.updateMatrix();
        this.slabInst.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(pt.x - cosY * 0.72, pt.y + 0.16, pt.z - sinY * 0.72);
        _dummy.updateMatrix();
        this.leftRailInst.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(pt.x + cosY * 0.72, pt.y + 0.16, pt.z + sinY * 0.72);
        _dummy.updateMatrix();
        this.rightRailInst.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(pt.x + cosY * 1.28, pt.y + 0.25, pt.z + sinY * 1.28);
        _dummy.updateMatrix();
        this.thirdRailInst.setMatrixAt(i, _dummy.matrix);

        // Opposite Track: Smooth cubic S-curve easement (Zero broken track / 斷軌, Zero platform clipping / 插到月台)
        const opp = getOppositeTrackLateralOffset(this.route, midS);
        const oppLat = opp.offset;
        const oppYaw = pt.yaw + Math.atan(opp.dOffsetDs);
        const oppX = pt.x - cosY * oppLat;
        const oppZ = pt.z - sinY * oppLat;

        _dummy.position.set(oppX, pt.y - 0.06, oppZ);
        _dummy.rotation.set(pitch, -oppYaw, 0, 'YXZ');
        _dummy.updateMatrix();
        this.oppSlabInst.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(oppX - cosY * 0.72, pt.y + 0.16, oppZ - sinY * 0.72);
        _dummy.updateMatrix();
        this.oppLeftRailInst.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(oppX + cosY * 0.72, pt.y + 0.16, oppZ + sinY * 0.72);
        _dummy.updateMatrix();
        this.oppRightRailInst.setMatrixAt(i, _dummy.matrix);

        // Tunnel vs Elevated
        const isTunnel = pt.elevatedFactor < 0.28 && !inStation;
        if (isTunnel) {
          _dummy.position.set(pt.x, pt.y + 2.1, pt.z);
          _dummy.rotation.set(pitch, -pt.yaw, 0, 'YXZ');
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          this.boreInst.setMatrixAt(i, _dummy.matrix);
          this.ribInst.setMatrixAt(i, _dummy.matrix);

          const distSt = this.distToNearestUndergroundStation(midS);
          const t = THREE.MathUtils.clamp(1 - (distSt - 55) / 110, 0, 1);
          _colorA.copy(_darkTunnel).lerp(_approachGray, t);
          this.boreInst.setColorAt(i, _colorA);

          _dummy.position.set(pt.x - cosY * 2.95, pt.y + 1.85, pt.z - sinY * 2.95);
          _dummy.updateMatrix();
          this.rackLInst.setMatrixAt(i, _dummy.matrix);

          _dummy.position.set(pt.x + cosY * 2.95, pt.y + 1.85, pt.z + sinY * 2.95);
          _dummy.updateMatrix();
          this.rackRInst.setMatrixAt(i, _dummy.matrix);

          if (segIdx % 3 === 0) {
            _dummy.position.set(pt.x - cosY * 2.7, pt.y + 3.1, pt.z - sinY * 2.7);
            _dummy.updateMatrix();
            this.lightInst.setMatrixAt(i, _dummy.matrix);
          } else {
            _dummy.scale.set(0, 0, 0);
            _dummy.updateMatrix();
            this.lightInst.setMatrixAt(i, _dummy.matrix);
          }
        } else {
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          this.boreInst.setMatrixAt(i, _dummy.matrix);
          this.ribInst.setMatrixAt(i, _dummy.matrix);
          this.rackLInst.setMatrixAt(i, _dummy.matrix);
          this.rackRInst.setMatrixAt(i, _dummy.matrix);
          this.lightInst.setMatrixAt(i, _dummy.matrix);
        }

        const isElevated = pt.elevatedFactor >= 0.16 && !inStation;
        if (isElevated) {
          _dummy.scale.set(1, 1, 1);
          _dummy.position.set(pt.x, pt.y - 0.52, pt.z);
          _dummy.rotation.set(pitch, -pt.yaw, 0, 'YXZ');
          _dummy.updateMatrix();
          this.viaInst.setMatrixAt(i, _dummy.matrix);

          _dummy.position.set(pt.x - cosY * 2.55, pt.y + 0.45, pt.z - sinY * 2.55);
          _dummy.updateMatrix();
          this.paraLInst.setMatrixAt(i, _dummy.matrix);

          _dummy.position.set(pt.x + cosY * 2.55, pt.y + 0.45, pt.z + sinY * 2.55);
          _dummy.updateMatrix();
          this.paraRInst.setMatrixAt(i, _dummy.matrix);

          if (segIdx % 3 === 0) {
            _dummy.position.set(pt.x, pt.y - 7.6, pt.z);
            _dummy.rotation.set(0, 0, 0);
            _dummy.updateMatrix();
            this.colInst.setMatrixAt(i, _dummy.matrix);
          } else {
            _dummy.scale.set(0, 0, 0);
            _dummy.updateMatrix();
            this.colInst.setMatrixAt(i, _dummy.matrix);
          }

          // Grass patches every 6 segments
          if (segIdx % 6 === 0 && grassIdx < 12) {
            _dummy.scale.set(1, 1, 1);
            _dummy.position.set(pt.x, 0, pt.z);
            _dummy.rotation.set(0, -pt.yaw, 0);
            _dummy.updateMatrix();
            this.grassInst.setMatrixAt(grassIdx++, _dummy.matrix);
          }

          // Trees (alternating left/right)
          const side = segIdx % 2 === 0 ? -1 : 1;
          const treeLat = side * (9.5 + (Math.abs(segIdx * 5) % 8));
          const tx = pt.x + cosY * treeLat;
          const tz = pt.z + sinY * treeLat;
          _dummy.scale.set(1, 1, 1);
          _dummy.position.set(tx, 2.1, tz);
          _dummy.rotation.set(0, 0, 0);
          _dummy.updateMatrix();
          this.trunkInst.setMatrixAt(i, _dummy.matrix);

          const sc = 0.9 + (Math.abs(segIdx) % 3) * 0.2;
          _dummy.scale.set(sc, sc * 1.1, sc);
          _dummy.position.set(tx, 5.1, tz);
          _dummy.updateMatrix();
          this.crownInst.setMatrixAt(i, _dummy.matrix);

          // Colorful Town Residential Buildings
          if (segIdx % 2 === 0) {
            const bSide = segIdx % 4 === 0 ? -1 : 1;
            const bLat = bSide * (26 + (Math.abs(segIdx * 7) % 20));
            const w = 11 + (Math.abs(segIdx) % 6);
            const d = 11 + (Math.abs(segIdx * 3) % 6);
            const h = 16 + (Math.abs(segIdx * 5) % 22);
            _dummy.position.set(pt.x + cosY * bLat, h * 0.5, pt.z + sinY * bLat);
            _dummy.rotation.set(0, -pt.yaw, 0);
            _dummy.scale.set(w, h, d);
            _dummy.updateMatrix();
            this.bldgInst.setMatrixAt(i, _dummy.matrix);
            _colorB.setHex(townColors[Math.abs(segIdx) % townColors.length]);
            this.bldgInst.setColorAt(i, _colorB);
          } else {
            _dummy.scale.set(0, 0, 0);
            _dummy.updateMatrix();
            this.bldgInst.setMatrixAt(i, _dummy.matrix);
          }
        } else {
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          this.viaInst.setMatrixAt(i, _dummy.matrix);
          this.paraLInst.setMatrixAt(i, _dummy.matrix);
          this.paraRInst.setMatrixAt(i, _dummy.matrix);
          this.colInst.setMatrixAt(i, _dummy.matrix);
          this.trunkInst.setMatrixAt(i, _dummy.matrix);
          this.crownInst.setMatrixAt(i, _dummy.matrix);
          this.bldgInst.setMatrixAt(i, _dummy.matrix);
        }
      }

      // Hide unused grass slots
      for (let g = grassIdx; g < 12; g++) {
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.grassInst.setMatrixAt(g, _dummy.matrix);
      }

      [
        this.slabInst,
        this.leftRailInst,
        this.rightRailInst,
        this.thirdRailInst,
        this.oppSlabInst,
        this.oppLeftRailInst,
        this.oppRightRailInst,
        this.boreInst,
        this.ribInst,
        this.rackLInst,
        this.rackRInst,
        this.lightInst,
        this.viaInst,
        this.paraLInst,
        this.paraRInst,
        this.colInst,
        this.grassInst,
        this.trunkInst,
        this.crownInst,
        this.bldgInst,
      ].forEach((inst) => {
        inst.instanceMatrix.needsUpdate = true;
      });
      if (this.boreInst.instanceColor) this.boreInst.instanceColor.needsUpdate = true;
      if (this.bldgInst.instanceColor) this.bldgInst.instanceColor.needsUpdate = true;
    }

    // Update sleepers window independently every 2m
    const sleeperBaseIdx = Math.floor(positionMeters / SLEEPER_STEP) - 24;
    if (sleeperBaseIdx !== this.lastSleeperBaseIdx) {
      this.lastSleeperBaseIdx = sleeperBaseIdx;
      for (let i = 0; i < SLEEPER_SLOTS; i++) {
        const s = (sleeperBaseIdx + i) * SLEEPER_STEP;
        const minS = this.profile.minS ?? -280;
        if (s < minS || s > this.profile.totalLength) {
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          this.sleepersInst.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const pt = sampleTrackAt(this.profile, s);
        _dummy.scale.set(1, 1, 1);
        _dummy.position.set(pt.x, pt.y + 0.08, pt.z);
        _dummy.rotation.set(0, -pt.yaw, 0);
        _dummy.updateMatrix();
        this.sleepersInst.setMatrixAt(i, _dummy.matrix);
      }
      this.sleepersInst.instanceMatrix.needsUpdate = true;
    }
  }

  private buildStationRig(
    station: RouteStationInstance,
    route: ActiveRoute,
    profile: TrackGeometryProfile,
    stopTex: THREE.CanvasTexture,
    psdDoorTex: THREE.CanvasTexture,
    psdFixedTex: THREE.CanvasTexture,
    psdHeaderTex: THREE.CanvasTexture,
    apgDoorTexL: THREE.CanvasTexture,
    apgDoorTexR: THREE.CanvasTexture,
    apgFixedTex: THREE.CanvasTexture,
    underExhaustTex: THREE.CanvasTexture,
    waitingLineTex: THREE.CanvasTexture
  ): StationSceneRig {
    const group = new THREE.Group();
    const pt = sampleTrackAt(profile, station.stopMeters);
    group.position.set(pt.x, pt.y, pt.z);
    group.rotation.y = -pt.yaw;

    const isIsland = station.platformType === 'island' || station.doorSide === 'left';
    const sideSign = isIsland ? -1 : 1;
    const platLength = 175; // 175m expanded platform for 12 cars
    const platCenterZ = 68; // centered around train stop berth
    const platWidth = 7.0;
    const platCenterX = isIsland ? -5.25 : 5.25;

    // Station 0 is initial departure station (full PSD); all other stations are half-height APG (半高式月台門)
    const isApg = station.index > 0;

    // 1. Porcelain Reflective Tile Floor Deck
    const tileTex = createPorcelainTileTexture();
    const deckGeo = new THREE.BoxGeometry(platWidth, 1.05, platLength);
    const deckMat = new THREE.MeshStandardMaterial({
      map: tileTex,
      roughness: 0.22,
      metalness: 0.16,
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.set(platCenterX, 0.52, platCenterZ);
    group.add(deck);

    // Trackside under-platform exhaust system (Image 1: 月台下排氣系統 + 黃色虛線月台層結構)
    const exhaustGeo = new THREE.BoxGeometry(0.12, 0.44, platLength);
    const exhaustMat = new THREE.MeshLambertMaterial({ map: underExhaustTex });
    const exhaust = new THREE.Mesh(exhaustGeo, exhaustMat);
    exhaust.position.set(sideSign * 1.95, 0.52, platCenterZ);
    group.add(exhaust);

    // Yellow Tactile Guiding Strip for player's track edge
    const tactileGeo = new THREE.BoxGeometry(0.32, 0.04, platLength);
    const tactileMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
    const tactile = new THREE.Mesh(tactileGeo, tactileMat);
    tactile.position.set(sideSign * 1.98, 1.06, platCenterZ);
    group.add(tactile);

    // Floor Waiting Line Markings (Image 2 & 3: Waiting Line + tactile chevron marks)
    const waitDecalGeo = new THREE.PlaneGeometry(1.6, 1.1);
    waitDecalGeo.rotateX(-Math.PI / 2);
    const waitDecalMat = new THREE.MeshLambertMaterial({
      map: waitingLineTex,
      transparent: true,
    });
    this.disposables.push(exhaustGeo, exhaustMat, waitDecalGeo, waitDecalMat);

    for (let i = 0; i < 12; i++) {
      const zCenter = 6.0 + i * 11.2;
      const waitDecal = new THREE.Mesh(waitDecalGeo, waitDecalMat);
      waitDecal.position.set(sideSign * 2.7, 1.06, zCenter);
      group.add(waitDecal);
    }

    // Opposite Northbound station setup
    let oppDeck: THREE.Mesh | null = null;
    if (isIsland) {
      const oppTactile = new THREE.Mesh(tactileGeo, tactileMat);
      oppTactile.position.set(-8.52, 1.06, platCenterZ);
      group.add(oppTactile);

      const oppExhaust = new THREE.Mesh(exhaustGeo, exhaustMat);
      oppExhaust.position.set(-8.55, 0.52, platCenterZ);
      group.add(oppExhaust);

      // Central Structural Pillars down the platform spine
      const pillarGeo = new THREE.CylinderGeometry(0.35, 0.35, 4.4, 10);
      const pillarMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
      this.disposables.push(pillarGeo, pillarMat);
      for (let pz = 14; pz < platLength - 10; pz += 16) {
        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.set(platCenterX, 2.7, pz);
        group.add(pillar);
      }
    } else {
      // Side platform (Dual Facing Stations / 兩個車站 - 南下與北上月台)
      const wallGeo = new THREE.BoxGeometry(0.5, 4.4, platLength);
      const wallMat = new THREE.MeshLambertMaterial({
        color: station.elevated ? 0xe2e8f0 : 0xcbd5e1,
      });
      const backWall = new THREE.Mesh(wallGeo, wallMat);
      backWall.position.set(8.75, 2.8, platCenterZ);
      group.add(backWall);
      this.disposables.push(wallGeo, wallMat);

      // OPPOSITE NORTHBOUND STATION (北上月台 - 對向第二座完整車站!)
      const oppPlatCenterX = -10.65;
      oppDeck = new THREE.Mesh(deckGeo, deckMat);
      oppDeck.position.set(oppPlatCenterX, 0.52, platCenterZ);
      group.add(oppDeck);

      const oppTactile = new THREE.Mesh(tactileGeo, tactileMat);
      oppTactile.position.set(-7.38, 1.06, platCenterZ);
      group.add(oppTactile);

      const oppExhaust = new THREE.Mesh(exhaustGeo, exhaustMat);
      oppExhaust.position.set(-7.35, 0.52, platCenterZ);
      group.add(oppExhaust);

      const oppBackWall = new THREE.Mesh(wallGeo, wallMat);
      oppBackWall.position.set(-14.15, 2.8, platCenterZ);
      group.add(oppBackWall);

      const oppRoofGeo = new THREE.BoxGeometry(platWidth + 2.0, 0.35, platLength);
      const oppRoofMat = new THREE.MeshLambertMaterial({
        color: station.elevated ? 0xf1f5f9 : 0x94a3b8,
      });
      const oppRoof = new THREE.Mesh(oppRoofGeo, oppRoofMat);
      oppRoof.position.set(oppPlatCenterX, 4.95, platCenterZ);
      group.add(oppRoof);
      this.disposables.push(oppRoofGeo, oppRoofMat);
    }

    // Platform Canopy Roof
    const roofGeo = new THREE.BoxGeometry(platWidth + 2.0, 0.35, platLength);
    const roofMat = new THREE.MeshLambertMaterial({
      color: station.elevated ? 0xf1f5f9 : 0x94a3b8,
    });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(platCenterX, 4.95, platCenterZ);
    group.add(roof);

    let oppWallGeo: THREE.BoxGeometry | null = null;
    if (!station.elevated) {
      oppWallGeo = new THREE.BoxGeometry(0.5, 4.8, platLength);
      const oppWallMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
      const oppWall = new THREE.Mesh(oppWallGeo, oppWallMat);
      oppWall.position.set(isIsland ? -14.2 : -14.8, 2.5, platCenterZ);
      group.add(oppWall);
      this.disposables.push(oppWallMat);
    }

    // Suspended Ceiling LED Luminaire Light Bars
    const ceilingLightGeo = new THREE.BoxGeometry(platWidth - 2.2, 0.12, 1.8);
    const ceilingLightMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    for (let lz = 8; lz < platLength - 8; lz += 14) {
      const cLight = new THREE.Mesh(ceilingLightGeo, ceilingLightMat);
      cLight.position.set(platCenterX, 4.75, lz);
      group.add(cLight);
    }

    // Escalators for Major Hub Stations
    if (station.isMajor) {
      const escStepTex = createEscalatorStepTexture();
      const escStepsMat = new THREE.MeshLambertMaterial({ map: escStepTex });
      const escGlassMat = new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.45,
        roughness: 0.1,
      });
      const escRailMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
      const escStepGeo = new THREE.BoxGeometry(1.5, 0.35, 12.0);
      const escGlassGeo = new THREE.BoxGeometry(0.06, 1.05, 12.0);
      const escRailGeo = new THREE.BoxGeometry(0.12, 0.08, 12.2);
      this.disposables.push(
        escStepTex, escStepsMat, escGlassMat, escRailMat,
        escStepGeo, escGlassGeo, escRailGeo
      );

      for (const escZ of [36, 102]) {
        const escGroup = new THREE.Group();
        escGroup.position.set(platCenterX, 1.05, escZ);
        const steps = new THREE.Mesh(escStepGeo, escStepsMat);
        steps.position.set(0, 2.2, 0);
        steps.rotation.x = -0.42;
        escGroup.add(steps);

        const gL = new THREE.Mesh(escGlassGeo, escGlassMat);
        gL.position.set(-0.8, 2.8, 0);
        gL.rotation.x = -0.42;
        escGroup.add(gL);

        const gR = new THREE.Mesh(escGlassGeo, escGlassMat);
        gR.position.set(0.8, 2.8, 0);
        gR.rotation.x = -0.42;
        escGroup.add(gR);

        const rL = new THREE.Mesh(escRailGeo, escRailMat);
        rL.position.set(-0.8, 3.35, 0);
        rL.rotation.x = -0.42;
        escGroup.add(rL);

        const rR = new THREE.Mesh(escRailGeo, escRailMat);
        rR.position.set(0.8, 3.35, 0);
        rR.rotation.x = -0.42;
        escGroup.add(rR);
        group.add(escGroup);
      }
    }

    // Station Name Signs
    const signTex = createStationSignTexture(station, route.lineColor);
    const signGeo = new THREE.BoxGeometry(0.12, 1.0, 3.6);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    for (const zOffset of [12, 52, 92, 132]) {
      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(platCenterX, 3.55, zOffset);
      group.add(sign);
    }

    // Station Stop Marker (停車標)
    const stopSignGeo = new THREE.PlaneGeometry(0.62, 0.62);
    const stopSignMat = new THREE.MeshBasicMaterial({ map: stopTex });
    const stopSign = new THREE.Mesh(stopSignGeo, stopSignMat);
    stopSign.position.set(sideSign * 1.92, 2.2, 0);
    stopSign.rotation.y = sideSign === -1 ? Math.PI / 4 : -Math.PI / 4;
    group.add(stopSign);

    const redLampMat = new THREE.MeshBasicMaterial({
      color: _lampOffColor.clone(),
    });
    const amberLampMat = new THREE.MeshBasicMaterial({
      color: _lampOffColor.clone(),
    });
    this.disposables.push(redLampMat, amberLampMat);

    const psdLeftLeaves: THREE.Mesh[] = [];
    const psdRightLeaves: THREE.Mesh[] = [];
    const oppLeftLeaves: THREE.Mesh[] = [];
    const oppRightLeaves: THREE.Mesh[] = [];

    if (!isApg) {
      // ===== STATION 0: FULL-HEIGHT PSD (全高式月台門) =====
      const psdDoorGlassMat = new THREE.MeshStandardMaterial({
        map: psdDoorTex,
        transparent: true,
        roughness: 0.1,
        metalness: 0.08,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const psdFixedGlassMat = new THREE.MeshStandardMaterial({
        map: psdFixedTex,
        transparent: true,
        roughness: 0.1,
        metalness: 0.08,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const psdLineFrameMat = new THREE.MeshLambertMaterial({
        color: new THREE.Color(route.psdFrameColor),
      });
      const psdHeaderMat = new THREE.MeshLambertMaterial({
        map: psdHeaderTex,
      });

      const headerBeamGeo = new THREE.BoxGeometry(0.28, 0.48, platLength - 6);
      const headerBeam = new THREE.Mesh(headerBeamGeo, psdHeaderMat);
      headerBeam.position.set(sideSign * 1.82, 3.42, platCenterZ);
      group.add(headerBeam);

      const topColorRailGeo = new THREE.BoxGeometry(0.3, 0.1, platLength - 6);
      const topColorRail = new THREE.Mesh(topColorRailGeo, psdLineFrameMat);
      topColorRail.position.set(sideSign * 1.82, 3.16, platCenterZ);
      group.add(topColorRail);

      const lampGeo = new THREE.BoxGeometry(0.16, 0.11, 0.22);
      const pillarGeo = new THREE.BoxGeometry(0.18, 2.18, 0.24);
      const fixedGlassGeo = new THREE.PlaneGeometry(3.6, 2.1);
      const slideLeafGeo = new THREE.PlaneGeometry(0.95, 2.1);

      this.disposables.push(
        psdDoorGlassMat, psdFixedGlassMat, psdLineFrameMat, psdHeaderMat,
        headerBeamGeo, topColorRailGeo, lampGeo, pillarGeo, fixedGlassGeo, slideLeafGeo
      );

      for (let i = 0; i < 12; i++) {
        const zCenter = 6.0 + i * 11.2;
        const pillarA = new THREE.Mesh(pillarGeo, psdLineFrameMat);
        pillarA.position.set(sideSign * 1.82, 2.14, zCenter - 1.12);
        group.add(pillarA);

        const pillarB = new THREE.Mesh(pillarGeo, psdLineFrameMat);
        pillarB.position.set(sideSign * 1.82, 2.14, zCenter + 1.12);
        group.add(pillarB);

        if (i < 11) {
          const fixedGlass = new THREE.Mesh(fixedGlassGeo, psdFixedGlassMat);
          fixedGlass.position.set(sideSign * 1.82, 2.12, zCenter + 5.6);
          fixedGlass.rotation.y = sideSign === -1 ? Math.PI / 2 : -Math.PI / 2;
          group.add(fixedGlass);
        }

        const leafL = new THREE.Mesh(slideLeafGeo, psdDoorGlassMat);
        leafL.position.set(sideSign * 1.78, 2.12, zCenter - 0.48);
        leafL.rotation.y = sideSign === -1 ? Math.PI / 2 : -Math.PI / 2;
        leafL.userData = { baseZ: zCenter - 0.48 };
        group.add(leafL);
        psdLeftLeaves.push(leafL);

        const leafR = new THREE.Mesh(slideLeafGeo, psdDoorGlassMat);
        leafR.position.set(sideSign * 1.78, 2.12, zCenter + 0.48);
        leafR.rotation.y = sideSign === -1 ? -Math.PI / 2 : Math.PI / 2;
        leafR.userData = { baseZ: zCenter + 0.48 };
        group.add(leafR);
        psdRightLeaves.push(leafR);

        // Dual Aspect Indicator Lamps (Red & Amber side-by-side)
        const lamp = new THREE.Mesh(lampGeo, redLampMat);
        lamp.position.set(sideSign * 1.86, 3.71, zCenter - 0.22);
        group.add(lamp);

        const amberLamp = new THREE.Mesh(lampGeo, amberLampMat);
        amberLamp.position.set(sideSign * 1.86, 3.71, zCenter + 0.22);
        group.add(amberLamp);
      }
    } else {
      // ===== STATIONS 1..N: 1:1 HALF-HEIGHT APG (半高式月台門 - Image 1, 2, 3) =====
      // Stainless steel casing bottom + glass upper half + yellow caution band + route schematic map
      const apgDoorMatL = new THREE.MeshStandardMaterial({
        map: apgDoorTexL,
        transparent: true,
        roughness: 0.12,
        metalness: 0.45,
        depthWrite: false,
        side: THREE.DoubleSide,
        envMapIntensity: 1.4,
      });
      const apgDoorMatR = new THREE.MeshStandardMaterial({
        map: apgDoorTexR,
        transparent: true,
        roughness: 0.12,
        metalness: 0.45,
        depthWrite: false,
        side: THREE.DoubleSide,
        envMapIntensity: 1.4,
      });
      const apgFixedMat = new THREE.MeshStandardMaterial({
        map: apgFixedTex,
        transparent: true,
        roughness: 0.12,
        metalness: 0.45,
        depthWrite: false,
        side: THREE.DoubleSide,
        envMapIntensity: 1.4,
      });
      const apgStainlessMat = new THREE.MeshStandardMaterial({
        color: 0xCBD5E1,
        metalness: 0.82,
        roughness: 0.22,
        envMapIntensity: 1.5,
      });
      const apgLineCapMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(route.lineColor),
        metalness: 0.55,
        roughness: 0.28,
        envMapIntensity: 1.2,
      });

      // Realistic modular APG components:
      // Door openings are completely open; fixed sections between doors have stainless base + glass + handrail;
      // Stanchions (立柱) have realistic 3D depth and are set back on platform deck at x = sideSign * 2.12
      const gateX = sideSign * 2.12;
      const doorX = sideSign * 2.08;

      const apgPostGeo = new THREE.BoxGeometry(0.20, 1.48, 0.26);
      const apgMidStanchionGeo = new THREE.BoxGeometry(0.14, 1.48, 0.18);
      const apgSpanBaseGeo = new THREE.BoxGeometry(0.20, 0.38, 8.96);
      const apgSpanGlassGeo = new THREE.PlaneGeometry(8.96, 1.04);
      const apgLeafGeo = new THREE.PlaneGeometry(0.96, 1.45);

      // Route-specific casing curvature & warning lamp styling:
      // Blue Line (BL): curved metallic silver/blue upper fascia with larger oval/capsule warning lamp ("警示燈為橢圓形 且較大")
      // Orange Line (O): curved chamfered orange wall casing (matching user Photo 3) with solid warning lamp
      // Red (R) & Green (G) & Airport (A): distinct headers & housings
      let apgSpanCapGeo: THREE.BufferGeometry;
      let apgLampGeo: THREE.BufferGeometry;

      if (route.lineId === 'BL') {
        // Large prominent oval/capsule warning lamp (Photo 5: 警示燈為橢圓形 且較大)
        const ovalGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.30, 16);
        ovalGeo.rotateZ(Math.PI / 2);
        apgLampGeo = ovalGeo;
        // Curved soft convex header fascia casing
        apgSpanCapGeo = new THREE.BoxGeometry(0.24, 0.08, 8.96);
      } else if (route.lineId === 'O') {
        // Chamfered beveled orange wall casing (Photo 3: 頭前庄站 chamfered profile)
        apgSpanCapGeo = new THREE.BoxGeometry(0.26, 0.11, 8.96);
        apgLampGeo = new THREE.BoxGeometry(0.13, 0.09, 0.22);
      } else if (route.lineId === 'LB') {
        // Sanying Line: Modern light-blue streamlined elevated platform canopy with sleek capsule LED indicator
        apgSpanCapGeo = new THREE.BoxGeometry(0.25, 0.09, 8.96);
        const roundGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.26, 16);
        roundGeo.rotateZ(Math.PI / 2);
        apgLampGeo = roundGeo;
      } else if (route.lineId === 'BR') {
        // Wenhu Line: Classic medium-capacity elevated platform full-height/half-height canopy with amber warning indicator
        apgSpanCapGeo = new THREE.BoxGeometry(0.24, 0.08, 8.96);
        apgLampGeo = new THREE.BoxGeometry(0.12, 0.08, 0.22);
      } else {
        apgSpanCapGeo = new THREE.BoxGeometry(0.22, 0.06, 8.96);
        apgLampGeo = new THREE.BoxGeometry(0.12, 0.08, 0.24);
      }

      // Front end lead barrier from End Wall Gate (z = -1.5) to first door pillar (z = 4.90)
      const leadLength = 6.4;
      const apgLeadBaseGeo = new THREE.BoxGeometry(0.20, 0.38, leadLength);
      const apgLeadGlassGeo = new THREE.PlaneGeometry(leadLength, 1.04);
      const apgLeadCapGeo = new THREE.BoxGeometry(0.22, 0.06, leadLength);

      this.disposables.push(
        apgDoorMatL, apgDoorMatR, apgFixedMat, apgStainlessMat, apgLineCapMat,
        apgPostGeo, apgMidStanchionGeo, apgSpanBaseGeo, apgSpanGlassGeo, apgSpanCapGeo,
        apgLeafGeo, apgLampGeo, apgLeadBaseGeo, apgLeadGlassGeo, apgLeadCapGeo
      );

      // Add front-end lead barrier connecting to End Wall Gate
      const leadBase = new THREE.Mesh(apgLeadBaseGeo, apgStainlessMat);
      leadBase.position.set(gateX, 1.24, 1.7);
      group.add(leadBase);

      const leadGlass = new THREE.Mesh(apgLeadGlassGeo, apgFixedMat);
      leadGlass.position.set(gateX, 1.95, 1.7);
      leadGlass.rotation.y = sideSign === -1 ? Math.PI / 2 : -Math.PI / 2;
      group.add(leadGlass);

      const leadCap = new THREE.Mesh(apgLeadCapGeo, apgLineCapMat);
      leadCap.position.set(gateX, 2.49, 1.7);
      group.add(leadCap);

      const pillarDecalGeo = new THREE.PlaneGeometry(0.18, 0.36);
      this.disposables.push(pillarDecalGeo);

      // 12 APG Gate bays matching all 12 cars
      for (let i = 0; i < 12; i++) {
        const zCenter = 6.0 + i * 11.2;
        const carNum = Math.floor(i / 2) + 1;
        const doorNum = (i % 4) * 2 + 1;

        // 1. Left Post / Pillar (立柱 A)
        const postA = new THREE.Mesh(apgPostGeo, apgStainlessMat);
        postA.position.set(gateX, 1.78, zCenter - 1.10);
        group.add(postA);

        // 2. Right Post / Pillar (立柱 B)
        const postB = new THREE.Mesh(apgPostGeo, apgStainlessMat);
        postB.position.set(gateX, 1.78, zCenter + 1.10);
        group.add(postB);

        // Stanchion Pillar Signs: Car Number & Door Plaque (Photo 6 & 8)
        const pillarTex = createApgPillarTexture(carNum, doorNum);
        this.disposables.push(pillarTex);
        const pillarDecalMat = new THREE.MeshLambertMaterial({
          map: pillarTex,
          transparent: true,
        });
        this.disposables.push(pillarDecalMat);

        const decalA = new THREE.Mesh(pillarDecalGeo, pillarDecalMat);
        decalA.position.set(gateX + (sideSign === -1 ? -0.105 : 0.105), 1.78, zCenter - 1.10);
        decalA.rotation.y = sideSign === -1 ? -Math.PI / 2 : Math.PI / 2;
        group.add(decalA);

        const decalB = new THREE.Mesh(pillarDecalGeo, pillarDecalMat);
        decalB.position.set(gateX + (sideSign === -1 ? -0.105 : 0.105), 1.78, zCenter + 1.10);
        decalB.rotation.y = sideSign === -1 ? -Math.PI / 2 : Math.PI / 2;
        group.add(decalB);

        // 3. Sliding Glass Door Leaves (slide into post pockets)
        // Left Leaf: "小心月台間隙" + gap icon + crying child sticker (Photo 6 & 1)
        const leafL = new THREE.Mesh(apgLeafGeo, apgDoorMatL);
        leafL.position.set(doorX, 1.78, zCenter - 0.48);
        leafL.rotation.y = sideSign === -1 ? Math.PI / 2 : -Math.PI / 2;
        leafL.userData = { baseZ: zCenter - 0.48, baseX: doorX };
        group.add(leafL);
        psdLeftLeaves.push(leafL);

        // Right Leaf: "關門時勿強行進出" + 🚫 icon + crying child sticker (Photo 6 & 1)
        const leafR = new THREE.Mesh(apgLeafGeo, apgDoorMatR);
        leafR.position.set(doorX, 1.78, zCenter + 0.48);
        leafR.rotation.y = sideSign === -1 ? -Math.PI / 2 : Math.PI / 2;
        leafR.userData = { baseZ: zCenter + 0.48, baseX: doorX };
        group.add(leafR);
        psdRightLeaves.push(leafR);

        // Dual Aspect Indicator Lamps on APG door header (Red & Amber side-by-side)
        const lamp = new THREE.Mesh(apgLampGeo, redLampMat);
        lamp.position.set(sideSign * (Math.abs(gateX) + 0.02), 2.53, zCenter - 0.15);
        group.add(lamp);

        const amberLamp = new THREE.Mesh(apgLampGeo, amberLampMat);
        amberLamp.position.set(sideSign * (Math.abs(gateX) + 0.02), 2.53, zCenter + 0.15);
        group.add(amberLamp);

        // 4. Fixed Glass Barrier between this door and the next door (i < 11)
        if (i < 11) {
          const spanZ = zCenter + 5.6; // midpoint between zCenter + 1.10 and next zCenter - 1.10

          const spanBase = new THREE.Mesh(apgSpanBaseGeo, apgStainlessMat);
          spanBase.position.set(gateX, 1.24, spanZ);
          group.add(spanBase);

          const spanGlass = new THREE.Mesh(apgSpanGlassGeo, apgFixedMat);
          spanGlass.position.set(gateX, 1.95, spanZ);
          spanGlass.rotation.y = sideSign === -1 ? Math.PI / 2 : -Math.PI / 2;
          group.add(spanGlass);

          const spanCap = new THREE.Mesh(apgSpanCapGeo, apgLineCapMat);
          spanCap.position.set(gateX, 2.49, spanZ);
          group.add(spanCap);

          // 2 Intermediate vertical stanchions for structural realism
          const midStanchionA = new THREE.Mesh(apgMidStanchionGeo, apgStainlessMat);
          midStanchionA.position.set(gateX, 1.78, zCenter + 4.08);
          group.add(midStanchionA);

          const midStanchionB = new THREE.Mesh(apgMidStanchionGeo, apgStainlessMat);
          midStanchionB.position.set(gateX, 1.78, zCenter + 7.12);
          group.add(midStanchionB);
        }
      }

      // Opposite Track 2 Northbound APG gates if side platform
      if (!isIsland) {
        const oppGateX = -7.58;
        const oppDoorX = -7.54;

        // Front lead barrier
        const oppLeadBase = new THREE.Mesh(apgLeadBaseGeo, apgStainlessMat);
        oppLeadBase.position.set(oppGateX, 1.24, 1.7);
        group.add(oppLeadBase);

        const oppLeadGlass = new THREE.Mesh(apgLeadGlassGeo, apgFixedMat);
        oppLeadGlass.position.set(oppGateX, 1.95, 1.7);
        oppLeadGlass.rotation.y = -Math.PI / 2;
        group.add(oppLeadGlass);

        const oppLeadCap = new THREE.Mesh(apgLeadCapGeo, apgLineCapMat);
        oppLeadCap.position.set(oppGateX, 2.49, 1.7);
        group.add(oppLeadCap);

        for (let i = 0; i < 12; i++) {
          const zCenter = 6.0 + i * 11.2;

          const oPostA = new THREE.Mesh(apgPostGeo, apgStainlessMat);
          oPostA.position.set(oppGateX, 1.78, zCenter - 1.10);
          group.add(oPostA);

          const oPostB = new THREE.Mesh(apgPostGeo, apgStainlessMat);
          oPostB.position.set(oppGateX, 1.78, zCenter + 1.10);
          group.add(oPostB);

          const oLeafL = new THREE.Mesh(apgLeafGeo, apgDoorMatL);
          oLeafL.position.set(oppDoorX, 1.78, zCenter - 0.48);
          oLeafL.rotation.y = -Math.PI / 2;
          oLeafL.userData = { baseZ: zCenter - 0.48, baseX: oppDoorX };
          group.add(oLeafL);
          oppLeftLeaves.push(oLeafL);

          const oLeafR = new THREE.Mesh(apgLeafGeo, apgDoorMatR);
          oLeafR.position.set(oppDoorX, 1.78, zCenter + 0.48);
          oLeafR.rotation.y = Math.PI / 2;
          oLeafR.userData = { baseZ: zCenter + 0.48, baseX: oppDoorX };
          group.add(oLeafR);
          oppRightLeaves.push(oLeafR);

          if (i < 11) {
            const spanZ = zCenter + 5.6;

            const oSpanBase = new THREE.Mesh(apgSpanBaseGeo, apgStainlessMat);
            oSpanBase.position.set(oppGateX, 1.24, spanZ);
            group.add(oSpanBase);

            const oSpanGlass = new THREE.Mesh(apgSpanGlassGeo, apgFixedMat);
            oSpanGlass.position.set(oppGateX, 1.95, spanZ);
            oSpanGlass.rotation.y = -Math.PI / 2;
            group.add(oSpanGlass);

            const oSpanCap = new THREE.Mesh(apgSpanCapGeo, apgLineCapMat);
            oSpanCap.position.set(oppGateX, 2.49, spanZ);
            group.add(oSpanCap);

            const oMidA = new THREE.Mesh(apgMidStanchionGeo, apgStainlessMat);
            oMidA.position.set(oppGateX, 1.78, zCenter + 4.08);
            group.add(oMidA);

            const oMidB = new THREE.Mesh(apgMidStanchionGeo, apgStainlessMat);
            oMidB.position.set(oppGateX, 1.78, zCenter + 7.12);
            group.add(oMidB);
          }
        }
      }
    }

    // 3D Driver TV Monitor Screen + Wall Indicator Panel + Staff Security Barrier Gate (Image 2)
    const { rig: monitorRig, gateRig } = buildDriverMonitorAndIndicatorPanel(
      station,
      sideSign,
      this.disposables,
      route.lineColor
    );
    group.add(monitorRig.group);
    group.add(gateRig.group);

    // Opposite TV monitor for Northbound track if dual facing stations
    let oppMonitorRig: DriverPlatformMonitorRig | undefined = undefined;
    if (!isIsland) {
      const oppPanels = buildDriverMonitorAndIndicatorPanel(
        station,
        -1,
        this.disposables,
        route.lineColor
      );
      oppPanels.rig.group.position.set(-7.35, 1.05, 137.0); // Facing Northbound driver berth
      oppPanels.rig.group.rotation.y = Math.PI * 0.55;
      group.add(oppPanels.rig.group);
      oppMonitorRig = oppPanels.rig;
    }

    // High-fidelity Multi-Part Detailed NPCs (Humanoids with Hair, Eyes, Ears, Clothes, and Animated Mouths!)
    const detailedNpcs: DetailedNpcRig[] = [];

    // 1) Orderly waiting queues behind "Waiting Line" markings for doors 0..3
    for (let di = 0; di < 4; di++) {
      const zDoor = 6.0 + di * 11.2;
      for (let q = 0; q < 2; q++) {
        const qSign = q === 0 ? -1 : 1;
        const dNpc = buildDetailedNpcMesh(this.disposables, di * 2 + q, false);
        dNpc.doorZ = zDoor;
        dNpc.sideSign = sideSign;
        dNpc.waitX = sideSign * (2.85 + q * 0.45);
        dNpc.waitZ = zDoor + qSign * 1.15;
        dNpc.group.position.set(dNpc.waitX, 1.05, dNpc.waitZ);
        dNpc.group.rotation.y = sideSign === -1 ? Math.PI / 2 : -Math.PI / 2;
        group.add(dNpc.group);
        detailedNpcs.push(dNpc);
      }
    }

    // 2) Chatting NPC pairs standing near platform pillars (Image 3 atmosphere)
    for (let c = 0; c < 2; c++) {
      const cZ = 28 + c * 48;
      const chatA = buildDetailedNpcMesh(this.disposables, c * 2 + 10, true);
      chatA.group.position.set(platCenterX - 0.45, 1.05, cZ);
      chatA.group.rotation.y = Math.PI * 0.25;
      group.add(chatA.group);
      detailedNpcs.push(chatA);

      const chatB = buildDetailedNpcMesh(this.disposables, c * 2 + 11, true);
      chatB.group.position.set(platCenterX + 0.45, 1.05, cZ);
      chatB.group.rotation.y = -Math.PI * 0.75;
      group.add(chatB.group);
      detailedNpcs.push(chatB);
    }

    // Passenger alighting & boarding animation meshes
    const paxBodyGeo = new THREE.CapsuleGeometry(0.18, 0.72, 4, 6);
    const paxHeadGeo = new THREE.SphereGeometry(0.14, 8, 8);
    const outfitPalette = [0x1e3a8a, 0x0f766e, 0x991b1b, 0x334155, 0xb45309, 0x4338ca];
    const paxOutfitMats = outfitPalette.map(
      (hex) => new THREE.MeshLambertMaterial({ color: hex })
    );
    const paxHeadMat = new THREE.MeshLambertMaterial({ color: 0xf1c27d });
    const passengers: StationPassenger[] = [];

    const createPassengerMesh = (matIdx: number): THREE.Group => {
      const paxGroup = new THREE.Group();
      const body = new THREE.Mesh(paxBodyGeo, paxOutfitMats[matIdx % paxOutfitMats.length]);
      body.position.set(0, 0.6, 0);
      paxGroup.add(body);
      const head = new THREE.Mesh(paxHeadGeo, paxHeadMat);
      head.position.set(0, 1.27, 0);
      paxGroup.add(head);
      return paxGroup;
    };

    for (let doorIdx = 0; doorIdx < 6; doorIdx++) {
      const doorZ = 6.0 + doorIdx * 11.2;

      // Alighting passengers
      for (let a = 0; a < 2; a++) {
        const mesh = createPassengerMesh(doorIdx * 3 + a);
        mesh.position.set(sideSign * 0.9, 1.05, doorZ);
        mesh.visible = false;
        group.add(mesh);
        passengers.push({
          mesh,
          role: 'alight',
          doorZ,
          sideSign,
          queueOffsetZ: 0,
          waitX: sideSign * 0.9,
          exitX: sideSign * (3.7 + a * 0.75),
          exitZ: doorZ + (a === 0 ? -2.2 : 2.3),
          phaseOffset: doorIdx * 0.15 + a * 0.65,
        });
      }

      // Boarding passengers
      for (let b = 0; b < 2; b++) {
        const queueSign = b === 0 ? -1 : 1;
        const queueOffsetZ = queueSign * 1.28;
        const waitX = sideSign * (2.55 + (doorIdx % 2) * 0.25);
        const mesh = createPassengerMesh(doorIdx * 3 + b + 2);
        mesh.position.set(waitX, 1.05, doorZ + queueOffsetZ);
        group.add(mesh);
        passengers.push({
          mesh,
          role: 'board',
          doorZ,
          sideSign,
          queueOffsetZ,
          waitX,
          exitX: sideSign * 0.72,
          exitZ: doorZ,
          phaseOffset: doorIdx * 0.18 + b * 0.6,
        });
      }
    }

    group.updateMatrixWorld(true);
    const cam01Pos = new THREE.Vector3(sideSign * 2.55, 3.45, -1.5).applyMatrix4(group.matrixWorld);
    const cam01Target = new THREE.Vector3(sideSign * 1.75, 1.95, 45.0).applyMatrix4(group.matrixWorld);
    const cam02Pos = new THREE.Vector3(sideSign * 2.65, 3.45, 136.0).applyMatrix4(group.matrixWorld);
    const cam02Target = new THREE.Vector3(sideSign * 1.7, 1.9, 85.0).applyMatrix4(group.matrixWorld);

    this.disposables.push(
      tileTex, deckGeo, deckMat, tactileGeo, tactileMat, roofGeo, roofMat,
      ceilingLightGeo, ceilingLightMat, signTex, signGeo, signMat, stopSignGeo, stopSignMat,
      redLampMat, paxBodyGeo, paxHeadGeo, paxHeadMat, ...paxOutfitMats
    );
    if (oppWallGeo) this.disposables.push(oppWallGeo);

    return {
      station,
      group,
      isApg,
      psdLeftLeaves,
      psdRightLeaves,
      redLampMaterial: redLampMat,
      amberLampMaterial: amberLampMat,
      monitorRig,
      gateRig,
      oppMonitorRig,
      oppLeftLeaves,
      oppRightLeaves,
      detailedNpcs,
      passengers,
      passengerCycleTime: 0,
      cam01Pos,
      cam01Target,
      cam02Pos,
      cam02Target,
    };
  }

  private clearRouteObjects(): void {
    while (this.routeGroup.children.length > 0) {
      this.routeGroup.remove(this.routeGroup.children[0]);
    }
    this.npcTrains = [];
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
  }

  public renderFrame(state: TrainSimState, dt: number, elapsedSec: number): void {
    if (this.disposed || !this.profile) return;

    // Update sliding 560m window of track/tunnel/elevated instances
    this.updateSlidingWindow(state.positionMeters);

    const pt = sampleTrackAt(this.profile, state.positionMeters);
    const ptAhead = sampleTrackAt(this.profile, state.positionMeters + 12);

    _currentBg.copy(_tunnelBg).lerp(_skyBg, pt.elevatedFactor);
    (this.scene.background as THREE.Color).copy(_currentBg);
    this.sunLight.intensity = 0.35 + pt.elevatedFactor * 1.0;
    this.hemiLight.intensity = 0.75 + pt.elevatedFactor * 0.4;

    // Update realistic elevated sky system (natural dispersed clouds, god rays, celestial sky fish)
    if (this.skyGroup) {
      const isElevated = pt.elevatedFactor > 0.02;
      this.skyGroup.visible = isElevated;
      if (isElevated) {
        this.skyGroup.position.set(0, 0, pt.z);
        if (this.skyCloudTex) {
          this.skyCloudTex.offset.x = elapsedSec * 0.003;
          this.skyCloudTex.offset.y = elapsedSec * 0.0015;
        }
        const rayGlow = 0.15 + Math.sin(elapsedSec * 1.6) * 0.05;
        for (const ray of this.godRayMeshes) {
          (ray.material as THREE.MeshBasicMaterial).opacity = rayGlow * pt.elevatedFactor;
        }
        for (const fish of this.celestialFish) {
          const orbitAngle = elapsedSec * fish.speed + fish.seed;
          const fx = Math.cos(orbitAngle) * fish.radius;
          const fz = Math.sin(orbitAngle) * fish.radius;
          const fy = fish.baseY + Math.sin(elapsedSec * 1.2 + fish.seed) * 4.0;
          fish.group.position.set(fx, fy, fz);
          fish.group.rotation.y = -orbitAngle + Math.PI / 2;
          fish.group.rotation.z = Math.sin(orbitAngle * 2) * 0.08;
          fish.tail.rotation.y = Math.sin(elapsedSec * 4.2 + fish.seed) * 0.42;
        }
      }
    }

    const eyeHeight = 2.25;
    _pos.set(pt.x, pt.y + eyeHeight, pt.z);
    _ahead.set(ptAhead.x, ptAhead.y + eyeHeight, ptAhead.z);
    _forward.subVectors(_ahead, _pos).normalize();

    const yawDelta = pt.yaw - this.prevYaw;
    this.prevYaw = pt.yaw;
    const targetRoll = THREE.MathUtils.clamp(-yawDelta * 2.2, -0.028, 0.028);
    this.cabRoll = THREE.MathUtils.damp(this.cabRoll, targetRoll, 7, dt);

    // 起步微震 (Depart Shudder) & 煞車制動微震 (Brake Shudder)
    const isDeparting =
      state.notch.startsWith('P') && state.speedKmh > 0.05 && state.speedKmh < 35;
    const departShudder = isDeparting
      ? (Math.sin(elapsedSec * 34) * 0.0035 + Math.sin(elapsedSec * 19) * 0.002) *
        Math.min(1, Math.max(0.2, (35 - state.speedKmh) / 25))
      : 0;

    const isBraking =
      (state.notch.startsWith('B') || state.notch === 'EB') && state.speedKmh > 0.5;
    const isEB = state.notch === 'EB';
    const brakeAmp = isEB ? 0.0075 : 0.0038;
    const brakeShudder = isBraking
      ? (Math.sin(elapsedSec * 28) * brakeAmp + Math.sin(elapsedSec * 14) * (brakeAmp * 0.6)) *
        Math.min(1, state.speedKmh / 30)
      : 0;

    // 慣性俯仰後仰與前傾 (Inertia Pitch Kick)
    const targetPitchKick = isEB
      ? 0.016
      : isBraking
        ? 0.008 * Math.min(1, Math.abs(state.accelerationKmhPerSec) / 4)
        : isDeparting
          ? -0.006 * Math.min(1, Math.abs(state.accelerationKmhPerSec) / 3.5)
          : 0;
    this.cabPitchKick = THREE.MathUtils.damp(this.cabPitchKick, targetPitchKick, 5, dt);

    const speedVibration =
      (state.speedKmh > 3 ? Math.sin(elapsedSec * 24) * 0.002 * Math.min(1, state.speedKmh / 120) : 0) +
      departShudder +
      brakeShudder;

    const activeRig =
      this.stationRigs[state.dockedStationIndex ?? state.currentStationIndex];
    const isIsland =
      activeRig?.station.platformType === 'island' ||
      activeRig?.station.doorSide === 'left';
    const sideSign = isIsland ? -1 : 1;

    const targetStepOut = (this.isInspectingPlatform || this.cameraViewMode === 'platform') && state.speedKmh < 0.5 ? 1 : 0;
    this.stepOutAnimProgress = THREE.MathUtils.damp(this.stepOutAnimProgress, targetStepOut, 4.5, dt);

    if (this.cameraViewMode === 'chase') {
      // Third-person exterior chase camera (車外第三人稱追隨)
      const chaseDist = 18.0;
      const chaseHeight = 4.2;
      const angle = -pt.yaw + this.cabLookYaw;
      const chaseX = pt.x - Math.sin(angle) * chaseDist;
      const chaseZ = pt.z - Math.cos(angle) * chaseDist;
      const chaseY = pt.y + chaseHeight + this.cabLookPitch * 4;

      this.camera.position.set(chaseX, chaseY, chaseZ);
      this.camera.lookAt(pt.x, pt.y + 1.8, pt.z);
      this.cabRig.visible = false;
    } else if (this.stepOutAnimProgress > 0.02) {
      // Platform walking with smooth step-out doorway traversal animation (no instant teleport!)
      const walkProg = this.platformWalkProgress;
      const eyeH = 2.15;
      const targetPlatX = pt.x + sideSign * (1.45 + walkProg * 2.2);
      const targetPlatZ = pt.z + (-0.5 + walkProg * 7.5);

      const cabChairX = _pos.x;
      const cabChairY = _pos.y;
      const cabChairZ = _pos.z;

      const doorWayX = pt.x + sideSign * 1.55;
      const doorWayY = pt.y + 1.95;
      const doorWayZ = pt.z + 1.2;

      const t = this.stepOutAnimProgress;
      let camX: number, camY: number, camZ: number;
      if (t < 0.45) {
        const subT = t / 0.45;
        camX = THREE.MathUtils.lerp(cabChairX, doorWayX, subT);
        camY = THREE.MathUtils.lerp(cabChairY, doorWayY, subT);
        camZ = THREE.MathUtils.lerp(cabChairZ, doorWayZ, subT);
      } else {
        const subT = (t - 0.45) / 0.55;
        camX = THREE.MathUtils.lerp(doorWayX, targetPlatX, subT);
        camY = THREE.MathUtils.lerp(doorWayY, pt.y + eyeH, subT);
        camZ = THREE.MathUtils.lerp(doorWayZ, targetPlatZ, subT);
      }

      this.camera.position.set(camX, camY, camZ);
      const baseFacingYaw = -pt.yaw + (sideSign === -1 ? Math.PI * 0.45 : -Math.PI * 0.45);
      const targetFacingYaw = THREE.MathUtils.lerp(-pt.yaw, baseFacingYaw, t);
      this.camera.rotation.set(
        -this.cabLookPitch,
        targetFacingYaw + this.cabLookYaw,
        0,
        'YXZ'
      );
      this.cabRig.visible = this.stepOutAnimProgress < 0.35;
    } else {
      // Driver cab 1st-person
      this.camera.position.set(_pos.x, _pos.y + speedVibration, _pos.z);
      this.camera.lookAt(_ahead);
      this.camera.rotateZ(this.cabRoll);
      this.camera.rotateX(this.cabPitchKick);
      if (this.cabLookYaw !== 0 || this.cabLookPitch !== 0) {
        this.camera.rotateY(this.cabLookYaw);
        this.camera.rotateX(-this.cabLookPitch);
      }
      this.cabRig.visible = true;
      this.cabRig.position.copy(this.camera.position);
      this.cabRig.quaternion.copy(this.camera.quaternion);
    }

    this.trainBodyGroup.position.set(pt.x, pt.y, pt.z);
    this.trainBodyGroup.rotation.y = -pt.yaw;

    const activeDoorSideNum =
      state.openedDoorSide === 'left' ? -1 : state.openedDoorSide === 'right' ? 1 : 0;
    for (const leaf of this.trainDoorLeaves) {
      const baseZ = leaf.userData.baseZ as number;
      const dir = leaf.userData.dir as number;
      const side = leaf.userData.side as number;
      const prog = side === activeDoorSideNum ? state.doorProgress : 0;
      leaf.position.z = baseZ + dir * prog * 0.85;
    }

    if (state.wipersOn) {
      this.wiperPhase += dt * 4.2;
      const angle = Math.sin(this.wiperPhase) * 0.65;
      this.wiperLeft.rotation.z = angle;
      this.wiperRight.rotation.z = angle;
    } else {
      this.wiperLeft.rotation.z = THREE.MathUtils.damp(this.wiperLeft.rotation.z, 0.55, 8, dt);
      this.wiperRight.rotation.z = THREE.MathUtils.damp(this.wiperRight.rotation.z, 0.55, 8, dt);
    }

    this.headlightPoint.intensity = state.headlightsOn ? 2.0 : 0;
    this.headlightPoint.position
      .copy(_pos)
      .addScaledVector(_forward, 15)
      .setY(pt.y + 1.6);

    // Autonomous NPC Trains running on opposite track
    for (const npc of this.npcTrains) {
      let nearestStDist = 9999;
      let dockedStation: RouteStationInstance | null = null;
      for (const st of this.route.stations) {
        const d = Math.abs(npc.s - st.stopMeters);
        if (d < nearestStDist) {
          nearestStDist = d;
          dockedStation = st;
        }
      }

      // Approach station: decelerate smoothly
      if (nearestStDist < 85 && npc.speedKmh > 0.5) {
        npc.speedKmh = Math.max(0, npc.speedKmh - 16 * dt);
        if (npc.speedKmh <= 0.5) {
          npc.speedKmh = 0;
          npc.doorsState = 'OPENING';
          npc.dwellTimer = 0;
        }
      } else if (npc.speedKmh === 0) {
        // Stopped at station: autonomous door open / wait / door close cycle
        npc.dwellTimer += dt;
        if (npc.doorsState === 'OPENING') {
          npc.doorProgress = Math.min(1, npc.doorProgress + dt * 1.5);
          if (npc.doorProgress >= 1) npc.doorsState = 'OPEN';
        } else if (npc.doorsState === 'OPEN') {
          if (npc.dwellTimer > 5.0) {
            npc.doorsState = 'CLOSING';
          }
        } else if (npc.doorsState === 'CLOSING') {
          npc.doorProgress = Math.max(0, npc.doorProgress - dt * 1.5);
          if (npc.doorProgress <= 0) {
            npc.doorsState = 'CLOSED';
            // Start accelerating away from station
            npc.speedKmh = 14;
            npc.dwellTimer = 0;
          }
        }
      } else {
        // Cruising / accelerating
        if (npc.speedKmh < 68) {
          npc.speedKmh = Math.min(68, npc.speedKmh + 14 * dt);
        }
        npc.doorsState = 'CLOSED';
        npc.doorProgress = 0;
      }

      // Animate NPC door meshes
      const doorSlideDist = 0.55 * npc.doorProgress;
      for (let di = 0; di < npc.doorLeaves.length; di++) {
        const sign = di % 2 === 0 ? -1 : 1;
        npc.doorLeaves[di].position.z = npc.doorBaseZ[di] + sign * doorSlideDist;
      }

      // Move NPC along opposite track with smooth continuous cubic S-curve easement (Zero broken track / 斷軌, Zero platform clipping / 插到月台)
      const totalL = Math.max(200, this.profile.totalLength - 10);
      npc.s = (npc.s + (npc.speedKmh / 3.6) * dt) % totalL;
      const npcPt = sampleTrackAt(this.profile, npc.s);
      const cosN = Math.cos(npcPt.yaw);
      const sinN = Math.sin(npcPt.yaw);

      const opp = getOppositeTrackLateralOffset(this.route, npc.s);
      const oppOffset = opp.offset;
      const oppYaw = -npcPt.yaw + Math.PI - Math.atan(opp.dOffsetDs);

      npc.group.position.set(
        npcPt.x - cosN * oppOffset,
        npcPt.y,
        npcPt.z - sinN * oppOffset
      );
      npc.group.rotation.y = oppYaw;
    }

    // Station distance culling + 1:1 PSD door sliding + non-glare blinking red lamp
    // Door latch mechanical unlatching click "喀" sound when doors start opening
    if (state.doorStatus === 'OPENING') {
      if (!this.doorLatchPlayed) {
        this.doorLatchPlayed = true;
        metroAudio.playDoorLatchClick();
      }
    } else if (state.doorStatus === 'CLOSED') {
      this.doorLatchPlayed = false;
    }

    for (const rig of this.stationRigs) {
      const dist = Math.abs(state.positionMeters - rig.station.stopMeters);
      const isVisible = dist < 480;
      rig.group.visible = isVisible;
      if (!isVisible) continue;

      const isCurrentDocked =
        state.dockedStationIndex === rig.station.index || dist < 42;
      const isApproaching =
        rig.station.index === state.nextStationIndex &&
        state.distToNextStation < 220 &&
        !state.skippedStations[rig.station.index];

      const matchesPsdSide = state.openedDoorSide === rig.station.doorSide;
      // APG doors unlatch & pop slightly ahead of train doors
      let psdProg = 0;
      if (isCurrentDocked && matchesPsdSide) {
        if (state.doorStatus === 'OPENING') {
          psdProg = Math.min(1, state.psdProgress * 1.15 + (state.doorProgress > 0 ? 0.05 : 0));
        } else {
          psdProg = state.psdProgress;
        }
      }

      const popX = (state.doorStatus === 'OPENING' && psdProg > 0)
        ? Math.sin(Math.min(Math.PI, psdProg * Math.PI * 2)) * 0.02
        : 0;

      for (const leafL of rig.psdLeftLeaves) {
        leafL.position.z = (leafL.userData.baseZ as number) - psdProg * 0.88;
        if (leafL.userData.baseX !== undefined) {
          leafL.position.x = (leafL.userData.baseX as number) + (leafL.userData.baseX > 0 ? -popX : popX);
        }
      }
      for (const leafR of rig.psdRightLeaves) {
        leafR.position.z = (leafR.userData.baseZ as number) + psdProg * 0.88;
        if (leafR.userData.baseX !== undefined) {
          leafR.position.x = (leafR.userData.baseX as number) + (leafR.userData.baseX > 0 ? -popX : popX);
        }
      }
      for (const leafL of rig.oppLeftLeaves) {
        leafL.position.z = (leafL.userData.baseZ as number) - psdProg * 0.88;
      }
      for (const leafR of rig.oppRightLeaves) {
        leafR.position.z = (leafR.userData.baseZ as number) + psdProg * 0.88;
      }

      // Update 3D Platform Driver TV Monitor & 3 Wall Indicators (安全迴路燈, 月台門燈, 車廂門燈) + 24-lamp test cabinet
      if (rig.monitorRig) {
        const apgAllClosed = psdProg === 0;
        const carDoorsAllClosed = state.doorStatus === 'CLOSED';
        const isSafetyLoopGreen = apgAllClosed && carDoorsAllClosed;
        const blink = Math.sin(elapsedSec * 9) > 0;

        // 1) 【安全迴路燈】：當列車所有車門與月台門皆關閉鎖定、無異常時亮「綠燈」；只要有任何一扇門未關或未解鎖則亮「紅燈」
        if (isSafetyLoopGreen) {
          rig.monitorRig.safetyLoopLampMat.color.setHex(0x22c55e); // Green
        } else {
          rig.monitorRig.safetyLoopLampMat.color.setHex(0xef4444); // Red
        }

        // 2) 【月台門燈】：月台門開啟時亮「黃燈／閃爍」，過站不停時改為「閃黃色」，完全關閉時亮「綠燈」
        const isStationSkipped = state.skipMode === 'SKIP_ALL' || Boolean(state.skippedStations[rig.station.index]);
        if (isStationSkipped) {
          rig.monitorRig.psdAllClosedLampMat.color.setHex(blink ? 0xf59e0b : 0x451a03); // Blinking amber for skip
        } else if (apgAllClosed) {
          rig.monitorRig.psdAllClosedLampMat.color.setHex(0x22c55e); // Green
        } else {
          rig.monitorRig.psdAllClosedLampMat.color.setHex(blink ? 0xf59e0b : 0x451a03); // Blinking amber
        }

        // 3) 【車廂門燈】：列車車廂門開啟時亮「黃燈／閃爍」，完全關閉時亮「綠燈」
        if (carDoorsAllClosed) {
          rig.monitorRig.carDoorsClosedLampMat.color.setHex(0x22c55e); // Green
        } else {
          rig.monitorRig.carDoorsClosedLampMat.color.setHex(blink ? 0xf59e0b : 0x451a03); // Blinking amber
        }

        // 4) 出發號誌綠燈
        if (isSafetyLoopGreen) {
          rig.monitorRig.departureSignalLampMat.color.setHex(0x22c55e);
        } else {
          rig.monitorRig.departureSignalLampMat.color.setHex(0x14532d);
        }

        // 5) 24-lamp Platform Screen Door Test Cabinet (上 12 顆、下 12 顆 - Photo 2)
        // 關閉時：上面的 12 顆全部亮綠燈 (0x22C55E)，下面的 12 顆微暗紅
        // 開啟時：下面的 12 顆全部亮紅燈 (0xEF4444)，上面的 12 顆微暗綠
        // 過站不停時：24 顆全部同步閃黃燈 (0xF59E0B)
        if (isStationSkipped) {
          const amberColor = blink ? 0xf59e0b : 0x451a03;
          rig.monitorRig.upperTestLampsMat.color.setHex(amberColor);
          rig.monitorRig.lowerTestLampsMat.color.setHex(amberColor);
        } else if (apgAllClosed) {
          rig.monitorRig.upperTestLampsMat.color.setHex(0x22c55e);
          rig.monitorRig.lowerTestLampsMat.color.setHex(0x450a0a);
        } else {
          rig.monitorRig.upperTestLampsMat.color.setHex(0x052e16);
          rig.monitorRig.lowerTestLampsMat.color.setHex(0xef4444);
        }

        // Redraw 42" multi-split live CCTV monitor with animated passenger & door movement
        rig.monitorRig.redraw(
          state.doorStatus,
          isSafetyLoopGreen,
          this.staffGateUnlocked,
          state.doorProgress,
          elapsedSec
        );
      }

      // Staff Security Barrier Gate (Image 2): swings open 90° when unlocked with train model code
      if (rig.gateRig) {
        const targetGateAngle = (isCurrentDocked && this.staffGateUnlocked) ? Math.PI / 2 : 0;
        rig.gateRig.gateLeaf.rotation.y = THREE.MathUtils.damp(
          rig.gateRig.gateLeaf.rotation.y,
          targetGateAngle,
          6,
          dt
        );
      }

      // Chatting NPC mouth animation (mouths animate when chatting)
      for (const dNpc of rig.detailedNpcs) {
        if (dNpc.isChatting && dNpc.mouthMesh) {
          const mScale = 0.6 + Math.abs(Math.sin(elapsedSec * 12 + dNpc.phaseOffset)) * 1.5;
          dNpc.mouthMesh.scale.y = mScale;
        }
      }

      // Animate passengers alighting (out of train) & boarding (into train)
      if (isCurrentDocked && matchesPsdSide && psdProg > 0.35) {
        rig.passengerCycleTime += dt;
        const cycleT = rig.passengerCycleTime;
        for (const pax of rig.passengers) {
          if (pax.role === 'alight') {
            const localT = cycleT - pax.phaseOffset;
            if (localT < 0) {
              pax.mesh.visible = false;
            } else if (localT < 1.35) {
              // Step out of train door through PSD onto platform
              const u = localT / 1.35;
              pax.mesh.visible = true;
              const startX = pax.waitX;
              const midX = pax.sideSign * 2.45;
              pax.mesh.position.set(
                startX + (midX - startX) * u,
                1.05 + Math.abs(Math.sin(localT * 10)) * 0.055,
                pax.doorZ
              );
            } else if (localT < 3.1) {
              // Fan out onto platform toward exit
              const u = (localT - 1.35) / 1.75;
              const smooth = u * u * (3 - 2 * u);
              const midX = pax.sideSign * 2.45;
              pax.mesh.visible = true;
              pax.mesh.position.set(
                midX + (pax.exitX - midX) * smooth,
                1.05 + Math.abs(Math.sin(localT * 10)) * 0.055,
                pax.doorZ + (pax.exitZ - pax.doorZ) * smooth
              );
            } else {
              pax.mesh.visible = true;
              pax.mesh.position.set(pax.exitX, 1.05, pax.exitZ);
            }
          } else {
            // Boarding passenger: wait for alighting wave, then step to doorway and enter train
            const localT = cycleT - (1.45 + pax.phaseOffset);
            if (localT < 0) {
              pax.mesh.visible = true;
              pax.mesh.position.set(pax.waitX, 1.05, pax.doorZ + pax.queueOffsetZ);
            } else if (localT < 0.85) {
              // Step sideways to doorway center
              const u = localT / 0.85;
              const smooth = u * u * (3 - 2 * u);
              const doorAlignX = pax.sideSign * 2.3;
              pax.mesh.visible = true;
              pax.mesh.position.set(
                pax.waitX + (doorAlignX - pax.waitX) * smooth,
                1.05 + Math.abs(Math.sin(localT * 10)) * 0.055,
                pax.doorZ + pax.queueOffsetZ * (1 - smooth)
              );
            } else if (localT < 2.15) {
              // Walk through open PSD & train door into the car
              const u = (localT - 0.85) / 1.3;
              const doorAlignX = pax.sideSign * 2.3;
              pax.mesh.visible = true;
              pax.mesh.position.set(
                doorAlignX + (pax.exitX - doorAlignX) * u,
                1.05 + Math.abs(Math.sin(localT * 10)) * 0.055,
                pax.doorZ
              );
            } else {
              // Inside train car
              pax.mesh.visible = false;
            }
          }
        }
      } else if (!isCurrentDocked || state.doorStatus === 'CLOSED') {
        rig.passengerCycleTime = 0;
        for (const pax of rig.passengers) {
          if (pax.role === 'alight') {
            pax.mesh.visible = false;
            pax.mesh.position.set(pax.waitX, 1.05, pax.doorZ);
          } else {
            pax.mesh.visible = true;
            pax.mesh.position.set(pax.waitX, 1.05, pax.doorZ + pax.queueOffsetZ);
          }
        }
      }

      // Approach 80m Detection & Dual Lamp System (Red & Amber Lamps):
      // - "兩種燈號都要有啊。紅燈還有黃燈都要有，不能因為有了新的燈號原本的燈號就忘了"
      // - "判定的方式請你判定成是否為跳站跳站就是黃燈常亮，如果檢測到判定為每站皆停，那就是紅燈常亮"
      // - "然後你原本的紅燈還有新增的黃燈他們的亮的方式是跟以前一樣，當列車距離80公尺時開始亮燈"
      const isStationSkipped = state.skipMode === 'SKIP_ALL' || Boolean(state.skippedStations[rig.station.index]);
      const doorsActive = isCurrentDocked && state.doorStatus !== 'CLOSED';
      const isWithin80m = dist <= 80 && (isApproaching || isCurrentDocked);

      if (isWithin80m || isCurrentDocked) {
        if (isStationSkipped) {
          // Skip station -> Solid Amber lamp ("黃燈常亮")
          rig.amberLampMaterial.color.setHex(0xf59e0b);
          rig.redLampMaterial.color.copy(_lampOffColor);
        } else {
          // Stop station ("每站皆停") -> Solid Red lamp ("紅燈常亮")
          rig.amberLampMaterial.color.copy(_lampOffColor);
          if (doorsActive && state.doorStatus === 'CLOSING') {
            // Flashes red when doors are actively closing
            const blinkOn = Math.sin(elapsedSec * 8.0) > 0;
            rig.redLampMaterial.color.setHex(blinkOn ? 0xef4444 : 0x450a0a);
          } else {
            // Approaching within 80m or doors opening/open: Solid Red
            rig.redLampMaterial.color.setHex(0xef4444);
          }
        }
      } else {
        // Distance > 80m: Both lamps OFF
        rig.redLampMaterial.color.copy(_lampOffColor);
        rig.amberLampMaterial.color.copy(_lampOffColor);
      }
    }

    // Throttle CCTV canvas readback to every 4th frame so WebGL pipeline never stalls
    this.cctvCounter++;
    if (
      state.doorProgress > 0.02 &&
      this.cam01Canvas &&
      this.cam02Canvas &&
      this.cctvCounter % 4 === 0
    ) {
      const activeRig =
        this.stationRigs[state.dockedStationIndex ?? state.currentStationIndex];
      if (activeRig) {
        this.renderCctvMonitors(activeRig);
      }
    }

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, width, height);
    this.renderer.render(this.scene, this.camera);
  }

  private renderCctvMonitors(rig: StationSceneRig): void {
    if (!this.cam01Canvas || !this.cam02Canvas) return;
    const dpr = this.renderer.getPixelRatio();
    const w = 240;
    const h = 150;
    const drawW = Math.floor(w * dpr);
    const drawH = Math.floor(h * dpr);
    const glH = this.renderer.domElement.height;

    this.renderer.setScissorTest(true);
    this.renderer.setViewport(0, 0, w, h);
    this.renderer.setScissor(0, 0, w, h);

    this.cam01.position.copy(rig.cam01Pos);
    this.cam01.lookAt(rig.cam01Target);
    this.renderer.render(this.scene, this.cam01);
    const ctx1 = this.cam01Canvas.getContext('2d');
    if (ctx1) {
      ctx1.drawImage(
        this.renderer.domElement,
        0,
        glH - drawH,
        drawW,
        drawH,
        0,
        0,
        this.cam01Canvas.width,
        this.cam01Canvas.height
      );
    }

    this.cam02.position.copy(rig.cam02Pos);
    this.cam02.lookAt(rig.cam02Target);
    this.renderer.render(this.scene, this.cam02);
    const ctx2 = this.cam02Canvas.getContext('2d');
    if (ctx2) {
      ctx2.drawImage(
        this.renderer.domElement,
        0,
        glH - drawH,
        drawW,
        drawH,
        0,
        0,
        this.cam02Canvas.width,
        this.cam02Canvas.height
      );
    }

    this.renderer.setScissorTest(false);
  }

  public dispose(): void {
    this.disposed = true;
    window.removeEventListener('resize', this.handleResize);
    this.clearRouteObjects();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
