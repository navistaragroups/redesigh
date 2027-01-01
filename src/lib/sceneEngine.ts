import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  COPY,
  SegmentId,
  clamp,
  easeInOutCubic,
  latLonToVec3,
  smoothstep,
} from "./copy";
import {
  REVEAL_UNIFORMS,
  WIRE_UNIFORMS,
  injectReveal,
  makeFinaleFrameMaterial,
  makeFoilMaterial,
  makeGrainyMaterial,
  makeLiquidPearlMaterial,
  makeRisoMaterial,
} from "./shaders";
import { paintLivePageCanvas } from "./domPainter";

export interface GpuInfo {
  name: string;
  maxTex: number;
  soft: boolean;
}

export function detectGpu(): GpuInfo {
  if (typeof document === "undefined") {
    return { name: "", maxTex: 0, soft: false };
  }
  const c = document.createElement("canvas");
  const gl = c.getContext("webgl2") || c.getContext("webgl");
  if (!gl) return { name: "", maxTex: 0, soft: true };
  let name = "";
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  if (dbg) {
    name = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
  } else {
    name = String(gl.getParameter(gl.RENDERER) || "");
  }
  const maxTex = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0);
  const soft = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  return { name, maxTex, soft };
}

interface CamKeyframe {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  up: THREE.Vector3;
  fov: number;
  ap: number;
}

const Y_UP = new THREE.Vector3(0, 1, 0);
const kf = (
  pos: [number, number, number],
  look: [number, number, number],
  fov: number,
  ap = 1
): CamKeyframe => ({
  pos: new THREE.Vector3(...pos),
  look: new THREE.Vector3(...look),
  up: Y_UP.clone(),
  fov,
  ap,
});

const CAMS: Record<string, CamKeyframe> = {
  office: kf([2.9, 1.95, 4.0], [-0.6, 0.9, -1.6], 52, 0.9),
  officeB: kf([1.38, 1.92, 3.8], [-1.15, 0.77, -2.05], 49, 0.9),
  table: kf([-0.18, 1.71, 2.47], [-1.15, 0.78, 0.72], 32, 1.0),
  tableB: kf([-0.3, 1.68, 2.42], [-1.15, 0.78, 0.72], 31, 1.0),
  about: kf([-0.85, 1.5, 1.7], [-2.4, 1.56, -4.0], 44, 1.2),
  aboutB: kf([-1.15, 1.5, 1.2], [-2.35, 1.58, -4.0], 42, 1.2),
  people: kf([0.2, 1.72, 2.7], [-1.6, 1.65, -3.7], 44, 1.2),
  peopleB: kf([0.7, 1.74, 2.45], [-1.6, 1.65, -3.7], 42, 1.2),
  faves: kf([1.35, 1.25, 0.55], [3.9, 1.15, -3.2], 38, 1.5),
  favesB: kf([1.6, 1.22, 0.2], [3.9, 1.15, -3.2], 36, 1.5),
  pro: kf([1.38, 1.36, -1.25], [1.8, 1.22, -4.0], 40, 1.5),
  projects: kf([1.45, 1.33, -1.5], [1.8, 1.24, -4.0], 38, 1.5),
  projectsB: kf([1.52, 1.3, -1.68], [1.8, 1.24, -4.0], 37, 1.5),
  building: kf([13.5, 3.2, 21.0], [-0.5, 6.9, 0.0], 44, 0.7),
  buildingB: kf([19.4, 5.5, 25.5], [-0.5, 7.4, 0.0], 44, 0.7),
  bird: kf([0, 260, 0.6], [0, 0, 0], 32, 0.25),
  birdB: kf([0, 575, 0.6], [0, 0, 0], 32, 0.25),
};

const EXIT_SPLINE = new THREE.CatmullRomCurve3(
  [
    CAMS.projectsB.pos.clone(),
    new THREE.Vector3(0.9, 1.6, 0),
    new THREE.Vector3(0.35, 1.9, 2.8),
    new THREE.Vector3(1.2, 2.6, 9.5),
    new THREE.Vector3(6.5, 3.0, 16.5),
    CAMS.building.pos.clone(),
  ],
  false,
  "centripetal"
);

const RISE_SPLINE = new THREE.CatmullRomCurve3(
  [
    CAMS.buildingB.pos.clone(),
    new THREE.Vector3(22, 30, 46),
    new THREE.Vector3(14, 120, 40),
    CAMS.bird.pos.clone(),
  ],
  false,
  "centripetal"
);

const EARTH_RADIUS = 10;
const COIMBATORE_NORM = new THREE.Vector3(
  ...latLonToVec3(COPY.SITE.lat, COPY.SITE.lng, 1)
);
const NORTH_REF = new THREE.Vector3(
  ...latLonToVec3(COPY.SITE.lat + 0.05, COPY.SITE.lng, 1)
)
  .sub(COIMBATORE_NORM)
  .normalize();

function globeAnchor(deltaNorth: number): THREE.Vector3 {
  return COIMBATORE_NORM.clone().addScaledVector(NORTH_REF, deltaNorth).normalize();
}

const EARTH_CAMS = {
  low: {
    pos: COIMBATORE_NORM.clone().multiplyScalar(EARTH_RADIUS + 1.45),
    look: COIMBATORE_NORM.clone().multiplyScalar(EARTH_RADIUS),
    up: NORTH_REF.clone(),
    fov: 34,
  },
  high: {
    pos: COIMBATORE_NORM.clone().multiplyScalar(EARTH_RADIUS + 3.5),
    look: COIMBATORE_NORM.clone().multiplyScalar(EARTH_RADIUS),
    up: NORTH_REF.clone(),
    fov: 34,
  },
  horizon: {
    pos: globeAnchor(-0.2).multiplyScalar(EARTH_RADIUS + 2.5),
    look: globeAnchor(0.1).multiplyScalar(EARTH_RADIUS),
    up: globeAnchor(-0.2),
    fov: 38,
  },
  far: (() => {
    const s = Math.atan2(COIMBATORE_NORM.x, COIMBATORE_NORM.z);
    const pt = (da: number, el: number, mult: number) =>
      new THREE.Vector3(
        Math.sin(s + da) * Math.cos(el),
        Math.sin(el),
        Math.cos(s + da) * Math.cos(el)
      ).multiplyScalar(EARTH_RADIUS * mult);
    return {
      pos: pt(0.35, 0.2, 4.4),
      look: new THREE.Vector3(0, 0.1, 0),
      up: new THREE.Vector3(0.05, 1, 0).normalize(),
      fov: 36,
    };
  })(),
};

function makeTextCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface SceneCallbacks {
  onFailed: (why: string, note: string) => void;
  onPillClick: (pill: "red" | "blue") => void;
  onTeamSelect: (index: number) => void;
}

export class NavistaraSceneEngine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(44, 1, 0.05, 1200);
  private clock = new THREE.Clock();
  private rafId = 0;
  private disposed = false;

  private studioGroup = new THREE.Group();
  private earthGroup = new THREE.Group();
  private deviceGroup = new THREE.Group();
  private finaleGroup = new THREE.Group();

  private liveCanvas = document.createElement("canvas");
  private liveTexture: THREE.CanvasTexture;
  private screenMat: THREE.ShaderMaterial;

  private pearlUniforms: { value: number };
  private risoUniforms: {
    uTime: { value: number };
    uSize: { value: THREE.Vector2 };
    uPtr: { value: THREE.Vector3 };
    uGlow: { value: number };
  };
  private starMat: THREE.ShaderMaterial;
  private earthCloudsMesh: THREE.Mesh | null = null;
  private teamCards: THREE.Mesh[] = [];
  private pillMeshes: { mesh: THREE.Mesh; kind: "red" | "blue" }[] = [];
  private visitorLightsGroup = new THREE.Group();

  private ambientLight: THREE.AmbientLight;
  private sunLight: THREE.DirectionalLight;
  private roomLight: THREE.PointLight;

  private pointer = new THREE.Vector2(-9, -9);
  private raycaster = new THREE.Raycaster();
  private earthSpinYaw = 0;
  private earthSpinPitch = 0;
  private isDraggingEarth = false;
  private dragStart = { x: 0, y: 0 };

  private currentSeg: SegmentId = "page";
  private currentT = 0;
  private isDark = true;
  private callbacks: SceneCallbacks;

  private screenWorldCenter = new THREE.Vector3(0.3, 1.02, 1.2);
  private screenDistance = 0.65;

  constructor(
    private canvas: HTMLCanvasElement,
    dark: boolean,
    callbacks: SceneCallbacks
  ) {
    this.isDark = dark;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.ambientLight = new THREE.AmbientLight(0xd9ccff, 0.75);
    this.sunLight = new THREE.DirectionalLight(0xfff4ea, 1.85);
    this.sunLight.position.set(16, 24, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.roomLight = new THREE.PointLight(0xa084ff, 2.2, 18);
    this.roomLight.position.set(0, 3.1, 0);

    this.scene.add(this.ambientLight, this.sunLight, this.roomLight);
    this.scene.add(this.studioGroup, this.earthGroup);

    // Live 2D->3D Canvas Texture
    paintLivePageCanvas(
      this.liveCanvas,
      this.isDark,
      window.innerWidth,
      window.innerHeight
    );
    this.liveTexture = new THREE.CanvasTexture(this.liveCanvas);
    this.liveTexture.colorSpace = THREE.SRGBColorSpace;
    this.liveTexture.minFilter = THREE.LinearFilter;

    this.screenMat = new THREE.ShaderMaterial({
      uniforms: {
        tLive: { value: this.liveTexture },
        uLive: { value: 1 },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tLive;
        uniform float uLive;
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec3 live = texture2D(tLive, vUv).rgb;
          vec3 glow = vec3(0.41, 0.21, 0.98) * (0.25 + 0.15 * sin(uTime * 1.5 + vUv.y * 4.0));
          gl_FragColor = vec4(mix(glow + live * 0.6, live, uLive), 1.0);
        }
      `,
    });

    const pearl = makeLiquidPearlMaterial();
    this.pearlUniforms = pearl.uTime;

    const riso = makeRisoMaterial([3.5, 2.16]);
    this.risoUniforms = riso.uniforms;

    this.starMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uAmt: { value: 1 }, uPx: { value: 1.8 } },
      vertexShader: `
        attribute vec2 aS;
        uniform float uTime, uPx;
        varying float vA;
        void main() {
          vA = (0.55 + 0.45 * sin(uTime * (0.6 + aS.y * 0.5) + aS.x)) * min(1.0, aS.y);
          gl_PointSize = aS.y * uPx;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uAmt;
        varying float vA;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.05, length(d));
          gl_FragColor = vec4(vec3(1.4, 1.25, 1.85) * a * vA * uAmt, 1.0);
        }
      `,
    });

    this.buildStudio(pearl.mat, riso.mat);
    this.buildDistrictAndBuilding();
    this.buildEarth();

    this.resize(window.innerWidth, window.innerHeight);
    this.applyTheme(this.isDark);
    this.bindEvents();

    // Expose Fave-style telemetry hook for ?gl debug overlay
    (window as unknown as Record<string, unknown>).__glStat = {
      frames: 0,
      drawn: 0,
      readyAt: Math.round(performance.now() / 100) / 10,
      max: 0,
      threw: "",
    };

    this.animate();
  }

  private buildStudio(
    pearlMat: THREE.MeshPhysicalMaterial,
    risoMat: THREE.MeshStandardMaterial
  ): void {
    const plasterMat = makeGrainyMaterial(
      new THREE.MeshStandardMaterial({ color: 0xe9dcea, roughness: 0.88 }),
      1,
      1.2,
      0
    );
    const deskMat = makeGrainyMaterial(
      new THREE.MeshStandardMaterial({ color: 0xf3e6da, roughness: 0.65 }),
      0.8,
      1.5,
      0
    );
    const violetMat = injectReveal(
      new THREE.MeshStandardMaterial({
        color: 0x6835fc,
        roughness: 0.42,
        metalness: 0.15,
      })
    );
    const inkMat = injectReveal(
      new THREE.MeshStandardMaterial({
        color: 0x1c1b25,
        roughness: 0.5,
        metalness: 0.25,
      })
    );

    // Studio floor & back/side walls (12m x 9m x 3.6m)
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(12, 0.14, 9),
      plasterMat
    );
    floor.position.set(0, -0.07, 0);
    floor.receiveShadow = true;
    this.studioGroup.add(floor);

    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(12, 3.6, 0.2),
      plasterMat
    );
    backWall.position.set(0, 1.8, -4.5);
    backWall.receiveShadow = true;
    this.studioGroup.add(backWall);

    const rightWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 3.6, 9),
      plasterMat
    );
    rightWall.position.set(6.0, 1.8, 0);
    rightWall.receiveShadow = true;
    this.studioGroup.add(rightWall);

    // Desk (J: x=0.2, z=0.9, w=3.4, d=1.15, y=0.75)
    const deskTop = new THREE.Mesh(
      new RoundedBoxGeometry(3.4, 0.08, 1.15, 3, 0.02),
      deskMat
    );
    deskTop.position.set(0.2, 0.71, 0.9);
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    this.studioGroup.add(deskTop);

    for (const lx of [-1.35, 1.75]) {
      for (const lz of [0.42, 1.38]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.028, 0.7, 12),
          inkMat
        );
        leg.position.set(lx, 0.35, lz);
        this.studioGroup.add(leg);
      }
    }

    // Procedural Visitor Device (Laptop/Phone) sitting on Desk at (0.3, 0.75, 1.2)
    this.buildVisitorDevice();
    this.studioGroup.add(this.deviceGroup);

    // Red & Blue Pills on Desk Table
    const redPill = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.022, 0.045, 8, 16),
      injectReveal(
        new THREE.MeshPhysicalMaterial({
          color: 0xd92b4b,
          roughness: 0.12,
          clearcoat: 1,
        })
      )
    );
    redPill.position.set(-0.95, 0.77, 0.72);
    redPill.rotation.z = Math.PI / 2;
    redPill.rotation.y = 0.35;
    this.studioGroup.add(redPill);
    this.pillMeshes.push({ mesh: redPill, kind: "red" });

    const bluePill = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.022, 0.045, 8, 16),
      injectReveal(
        new THREE.MeshPhysicalMaterial({
          color: 0x397bff,
          roughness: 0.12,
          clearcoat: 1,
        })
      )
    );
    bluePill.position.set(-1.12, 0.77, 0.82);
    bluePill.rotation.z = Math.PI / 2;
    bluePill.rotation.y = -0.45;
    this.studioGroup.add(bluePill);
    this.pillMeshes.push({ mesh: bluePill, kind: "blue" });

    // About Milestone Plaque + Bookshelf (x=-2.4, z=-4.0)
    const aboutTex = makeTextCanvasTexture(1024, 640, (ctx) => {
      ctx.fillStyle = "#1a0f45";
      ctx.fillRect(0, 0, 1024, 640);
      ctx.strokeStyle = "#6835fc";
      ctx.lineWidth = 8;
      ctx.strokeRect(20, 20, 984, 600);
      ctx.fillStyle = "#a084ff";
      ctx.font = "600 28px monospace";
      ctx.fillText("NAVISTARA GROUPS · VERIFIED MILESTONES", 64, 96);
      ctx.fillStyle = "#efeaf5";
      ctx.font = "700 62px sans-serif";
      ctx.fillText("2025   ·   20 NIC   ·   2026", 64, 210);
      ctx.fillStyle = "#c9b8f0";
      ctx.font = "400 28px sans-serif";
      ctx.fillText("UDYAM-TN-23-0073293 · Micro Enterprise", 64, 290);
      ctx.fillText("Cumbum, Theni District · Tamil Nadu, India", 64, 340);
      ctx.fillStyle = "#ffffff";
      ctx.font = "italic 34px Georgia, serif";
      ctx.fillText("Technologies  ·  Visuals  ·  Logistics", 64, 460);
    });
    const aboutBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 1.44),
      injectReveal(new THREE.MeshBasicMaterial({ map: aboutTex }))
    );
    aboutBoard.position.set(-2.45, 1.65, -4.36);
    this.studioGroup.add(aboutBoard);

    // Philosophy Monument (Golden-Ratio Frame + Liquid Pearl Orb at x=-1.8, z=-3.98)
    const philoGroup = new THREE.Group();
    philoGroup.position.set(-1.6, 0, -3.7);
    philoGroup.rotation.y = 0.1;
    const basePlinth = new THREE.Mesh(
      new RoundedBoxGeometry(2.1, 0.14, 0.6, 2, 0.02),
      plasterMat
    );
    basePlinth.position.set(0, 0.07, 0);
    const frameL = new THREE.Mesh(
      new RoundedBoxGeometry(0.16, 2.7, 0.16, 2, 0.015),
      violetMat
    );
    frameL.position.set(-0.85, 1.49, 0);
    const frameR = new THREE.Mesh(
      new RoundedBoxGeometry(0.16, 2.7, 0.16, 2, 0.015),
      violetMat
    );
    frameR.position.set(0.85, 1.49, 0);
    const frameTop = new THREE.Mesh(
      new RoundedBoxGeometry(1.86, 0.16, 0.16, 2, 0.015),
      violetMat
    );
    frameTop.position.set(0, 2.8, 0);
    const pearlMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 96, 72),
      pearlMat
    );
    pearlMesh.position.set(0.05, 1.55, 0.05);
    pearlMesh.castShadow = true;
    philoGroup.add(basePlinth, frameL, frameR, frameTop, pearlMesh);
    this.studioGroup.add(philoGroup);

    // Team / Leadership Stage (i: x=2.95..6, z=-4.5..-2.2, h=0.3)
    const stage = new THREE.Mesh(
      new RoundedBoxGeometry(3.05, 0.3, 2.3, 2, 0.02),
      deskMat
    );
    stage.position.set(4.47, 0.15, -3.35);
    stage.receiveShadow = true;
    this.studioGroup.add(stage);

    const texLoader = new THREE.TextureLoader();
    COPY.TEAM.forEach((member, idx) => {
      const tex = texLoader.load(member.photo);
      tex.colorSpace = THREE.SRGBColorSpace;
      const cardMat = makeFoilMaterial(tex);
      const card = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.35), cardMat);
      card.position.set(3.45 + idx * 1.15, 1.15, -3.35);
      card.rotation.y = -0.45;
      card.userData = { teamIndex: idx };
      this.studioGroup.add(card);
      this.teamCards.push(card);
    });

    // Projects Wall Screen (V: x=1.8, y=1.24, z=-4.02, w=1.45, h=0.82)
    const projTex = makeTextCanvasTexture(1280, 720, (ctx) => {
      ctx.fillStyle = "#0c091c";
      ctx.fillRect(0, 0, 1280, 720);
      ctx.fillStyle = "#6835fc";
      ctx.fillRect(0, 0, 1280, 12);
      ctx.fillStyle = "#a084ff";
      ctx.font = "600 26px monospace";
      ctx.fillText("INNOVATION & ECOSYSTEM · NAVISTARA GROUPS", 64, 88);

      COPY.PROJECTS.forEach((p, idx) => {
        const x = 64 + idx * 590;
        ctx.fillStyle = "#181239";
        ctx.fillRect(x, 140, 540, 490);
        ctx.strokeStyle = "#6835fc";
        ctx.lineWidth = 3;
        ctx.strokeRect(x, 140, 540, 490);
        ctx.fillStyle = "#a084ff";
        ctx.font = "600 22px monospace";
        ctx.fillText(p.year.toUpperCase(), x + 36, 200);
        ctx.fillStyle = "#efeaf5";
        ctx.font = "700 44px sans-serif";
        ctx.fillText(p.name, x + 36, 265);
        ctx.fillStyle = "#c9b8f0";
        ctx.font = "400 21px sans-serif";
        const subWords = p.subtitle.split(" ");
        let line1 = "";
        let line2 = "";
        for (const w of subWords) {
          if ((line1 + " " + w).trim().length <= 30) {
            line1 = (line1 + " " + w).trim();
          } else {
            line2 = (line2 + " " + w).trim();
          }
        }
        ctx.fillText(line1, x + 36, 318);
        if (line2) ctx.fillText(line2.slice(0, 32), x + 36, 348);
        ctx.fillStyle = "#a39cc4";
        ctx.font = "400 18px sans-serif";
        p.objectives.slice(0, 3).forEach((obj, oi) => {
          const txt = obj.length > 36 ? obj.slice(0, 35) + "…" : obj;
          ctx.fillText("• " + txt, x + 36, 415 + oi * 46);
        });
      });
    });
    const projScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 0.98),
      injectReveal(new THREE.MeshBasicMaterial({ map: projTex }))
    );
    projScreen.position.set(1.8, 1.32, -4.34);
    this.studioGroup.add(projScreen);

    // Risograph Wall Art on Right Wall (m: x=5.88, y=1.95, z=0.35, w=3.5, h=2.16)
    const risoWall = new THREE.Mesh(
      new THREE.PlaneGeometry(3.5, 2.16),
      risoMat
    );
    risoWall.position.set(5.88, 1.95, 0.35);
    risoWall.rotation.y = -Math.PI / 2;
    this.studioGroup.add(risoWall);
  }

  private buildVisitorDevice(): void {
    this.deviceGroup.clear();
    const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
    const w = isMobile ? 0.34 : 0.68;
    const h = isMobile ? 0.64 : 0.42;
    const bodyMat = injectReveal(
      new THREE.MeshStandardMaterial({
        color: 0x3b3d4a,
        metalness: 0.88,
        roughness: 0.32,
      })
    );
    const bezelMat = injectReveal(
      new THREE.MeshStandardMaterial({
        color: 0x0b0b12,
        metalness: 0.25,
        roughness: 0.15,
      })
    );

    const chassis = new THREE.Mesh(
      new RoundedBoxGeometry(w, h, 0.022, 3, 0.012),
      bodyMat
    );
    const bezel = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 0.024, h - 0.024),
      bezelMat
    );
    bezel.position.z = 0.0115;

    const screenW = w - 0.044;
    const screenH = h - 0.044;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(screenW, screenH),
      this.screenMat
    );
    screen.position.z = 0.0122;

    this.deviceGroup.add(chassis, bezel, screen);

    if (!isMobile) {
      const base = new THREE.Mesh(
        new RoundedBoxGeometry(w, 0.018, 0.42, 3, 0.008),
        bodyMat
      );
      base.position.set(0, -h / 2 - 0.01, 0.21);
      this.deviceGroup.add(base);
    }

    this.deviceGroup.position.set(0.3, 0.75 + h / 2 + 0.02, 1.2);
    this.screenWorldCenter.set(0.3, 0.75 + h / 2 + 0.02, 1.212);
    this.screenDistance = screenH / (2 * Math.tan(THREE.MathUtils.degToRad(44) / 2));
  }

  private buildDistrictAndBuilding(): void {
    // 4-story Navistara Corporate Tower exterior wrapping studio (G: 12.6m x 9.6m x 16.7m)
    const brickMat = makeGrainyMaterial(
      new THREE.MeshStandardMaterial({ color: 0xdcbcb2, roughness: 0.85 }),
      1,
      1.0,
      1
    );
    const glassMat = injectReveal(
      new THREE.MeshPhysicalMaterial({
        color: 0x6835fc,
        roughness: 0.08,
        metalness: 0.15,
        transmission: 0.35,
        transparent: true,
        opacity: 0.72,
      })
    );
    const towerUpper = new THREE.Mesh(
      new RoundedBoxGeometry(12.6, 12.8, 9.6, 2, 0.08),
      brickMat
    );
    towerUpper.position.set(0, 10.3, 0);
    towerUpper.castShadow = true;
    this.studioGroup.add(towerUpper);

    const glassCrown = new THREE.Mesh(
      new THREE.BoxGeometry(12.75, 1.6, 9.75),
      glassMat
    );
    glassCrown.position.set(0, 15.6, 0);
    this.studioGroup.add(glassCrown);

    // Rooftop Navistara Sign
    const signTex = makeTextCanvasTexture(1024, 256, (ctx) => {
      ctx.fillStyle = "#1a0f45";
      ctx.fillRect(0, 0, 1024, 256);
      ctx.fillStyle = "#efeaf5";
      ctx.font = "700 68px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("NAVISTARA GROUPS", 512, 130);
      ctx.fillStyle = "#a084ff";
      ctx.font = "500 28px monospace";
      ctx.fillText("TAMIL NADU · INDIA", 512, 195);
    });
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 2.1),
      injectReveal(new THREE.MeshBasicMaterial({ map: signTex }))
    );
    signMesh.position.set(0, 17.8, 4.82);
    this.studioGroup.add(signMesh);

    // Procedural Tamil Nadu District City Grid (excluding center block)
    const cityMat = makeGrainyMaterial(
      new THREE.MeshStandardMaterial({ color: 0xc9b8f0, roughness: 0.9 }),
      0.8,
      0.25,
      0
    );
    const cityGeo = new THREE.BoxGeometry(1, 1, 1);
    const count = 96;
    const cityInst = new THREE.InstancedMesh(cityGeo, cityMat, count);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let gx = -5; gx <= 5 && idx < count; gx++) {
      for (let gz = -5; gz <= 5 && idx < count; gz++) {
        if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) continue;
        const h = 8 + ((Math.abs(gx * 17 + gz * 31) % 7) * 5.5);
        dummy.position.set(gx * 34, h / 2, gz * 34);
        dummy.scale.set(20, h, 20);
        dummy.updateMatrix();
        cityInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    cityInst.count = idx;
    this.studioGroup.add(cityInst);

    // Ground plane + Noyyal / Suruli River ribbon
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      makeGrainyMaterial(
        new THREE.MeshStandardMaterial({ color: 0x22145a, roughness: 0.95 }),
        0.6,
        0.08,
        0
      )
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.15;
    this.studioGroup.add(ground);

    const river = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 54),
      new THREE.MeshStandardMaterial({
        color: 0x431db6,
        roughness: 0.15,
        metalness: 0.65,
      })
    );
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, -0.05, -210);
    this.studioGroup.add(river);
  }

  private buildEarth(): void {
    const loader = new THREE.TextureLoader();
    const dayTex = loader.load("/textures/earth-day.webp");
    const nightTex = loader.load("/textures/earth-night.webp");
    const specTex = loader.load("/textures/earth-specular.webp");
    const normTex = loader.load("/textures/earth-normal.webp");
    const cloudTex = loader.load("/textures/earth-clouds.webp");
    dayTex.colorSpace = THREE.SRGBColorSpace;
    nightTex.colorSpace = THREE.SRGBColorSpace;

    const earthMat = new THREE.MeshPhongMaterial({
      map: dayTex,
      normalMap: normTex,
      specularMap: specTex,
      specular: new THREE.Color(0x6835fc),
      shininess: 18,
      emissiveMap: nightTex,
      emissive: new THREE.Color(0xa084ff),
      emissiveIntensity: 0.55,
    });
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS, 64, 64),
      earthMat
    );
    this.earthGroup.add(globe);

    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS + 0.14, 48, 48),
      new THREE.MeshStandardMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    this.earthCloudsMesh = clouds;
    this.earthGroup.add(clouds);

    // Atmosphere halo
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS + 0.45, 48, 48),
      new THREE.MeshBasicMaterial({
        color: 0x6835fc,
        transparent: true,
        opacity: 0.18,
        side: THREE.BackSide,
      })
    );
    this.earthGroup.add(halo);

    // Pins for Coimbatore & Cumbum (Theni District)
    for (const pin of [
      { lat: COPY.SITE.lat, lng: COPY.SITE.lng, color: 0xa084ff, size: 0.16 },
      {
        lat: COPY.SITE.theniLat,
        lng: COPY.SITE.theniLng,
        color: 0xffffff,
        size: 0.12,
      },
    ]) {
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(pin.size, 16, 16),
        new THREE.MeshBasicMaterial({ color: pin.color })
      );
      p.position.set(...latLonToVec3(pin.lat, pin.lng, EARTH_RADIUS + 0.12));
      this.earthGroup.add(p);
    }

    // Two orbital rings
    for (const [tiltX, tiltZ, rad] of [
      [0.42, 0.25, EARTH_RADIUS + 2.2],
      [-0.3, 0.65, EARTH_RADIUS + 3.4],
    ]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(rad, 0.025, 12, 120),
        new THREE.MeshBasicMaterial({
          color: 0xa084ff,
          transparent: true,
          opacity: 0.45,
        })
      );
      ring.rotation.set(tiltX, 0, tiltZ);
      this.earthGroup.add(ring);
    }

    // Twinkling starfield
    const starCount = 700;
    const pos = new Float32Array(starCount * 3);
    const aS = new Float32Array(starCount * 2);
    for (let i = 0; i < starCount; i++) {
      const u = 2 * Math.random() - 1;
      const th = 6.283 * Math.random();
      const s = Math.sqrt(1 - u * u);
      const r = 120 + 260 * Math.random();
      pos.set([s * Math.cos(th) * r, u * r, s * Math.sin(th) * r], i * 3);
      aS.set([6.283 * Math.random(), 0.8 + 2.4 * Math.pow(Math.random(), 3)], i * 2);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    starGeo.setAttribute("aS", new THREE.BufferAttribute(aS, 2));
    const stars = new THREE.Points(starGeo, this.starMat);
    this.earthGroup.add(stars);

    // Orbiting Finale Golden-Ratio Monument with finale-frame Earthshine shader
    const finaleMat = makeFinaleFrameMaterial(
      EARTH_RADIUS,
      new THREE.Vector3(1, 0.35, 0.5).normalize()
    );
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 0.22), finaleMat);
    barL.position.set(-0.72, 0, 0);
    const barB = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.18, 0.22), finaleMat);
    barB.position.set(0, -1.01, 0);
    const barT = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 0.22), finaleMat);
    barT.position.set(-0.17, 1.01, 0);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 0.22), finaleMat);
    barR.position.set(0.72, -0.38, 0);
    this.finaleGroup.add(barL, barB, barT, barR);
    this.finaleGroup.position.copy(
      COIMBATORE_NORM.clone().multiplyScalar(EARTH_RADIUS + 4.2)
    );
    this.finaleGroup.lookAt(0, 0, 0);
    this.earthGroup.add(this.finaleGroup);
    this.earthGroup.add(this.visitorLightsGroup);
  }

  public setVisitorLights(lights: Array<{ lat: number; lng: number }>): void {
    this.visitorLightsGroup.clear();
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const geo = new THREE.SphereGeometry(0.09, 10, 10);
    for (const pt of lights.slice(0, 40)) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(...latLonToVec3(pt.lat, pt.lng, EARTH_RADIUS + 0.15));
      this.visitorLightsGroup.add(m);
    }
  }

  public applyTheme(dark: boolean): void {
    this.isDark = dark;
    this.scene.background = new THREE.Color(dark ? 0x1a0f45 : 0xefeaf5);
    this.ambientLight.intensity = dark ? 0.45 : 0.85;
    this.sunLight.intensity = dark ? 0.85 : 1.9;
    this.roomLight.intensity = dark ? 3.2 : 1.4;
    this.risoUniforms.uGlow.value = dark ? 0.52 : 0.08;
    paintLivePageCanvas(
      this.liveCanvas,
      dark,
      window.innerWidth,
      window.innerHeight
    );
    this.liveTexture.needsUpdate = true;
  }

  public updateScroll(seg: SegmentId, t: number): void {
    this.currentSeg = seg;
    this.currentT = t;
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    WIRE_UNIFORMS.px.value = 2 / Math.max(1, h);
    this.buildVisitorDevice();
    paintLivePageCanvas(this.liveCanvas, this.isDark, w, h);
    this.liveTexture.needsUpdate = true;
  }

  private updateCamera(tElapsed: number): void {
    const seg = this.currentSeg;
    const t = this.currentT;
    const e = easeInOutCubic(t);

    const pos = new THREE.Vector3();
    const look = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    let fov = 44;

    this.studioGroup.visible = seg !== "earth" && !(seg === "loop" && t < 0.65);
    this.earthGroup.visible = seg === "zoomout" || seg === "earth" || seg === "loop";

    // Pixel-wave reveal front during "break"
    if (seg === "page") {
      REVEAL_UNIFORMS.uRevR.value = -1;
      this.screenMat.uniforms.uLive.value = 1;
    } else if (seg === "break") {
      REVEAL_UNIFORMS.uRevR.value = t * 18;
      this.screenMat.uniforms.uLive.value = 1 - smoothstep(0.05, 0.55, t);
    } else if (seg === "loop") {
      REVEAL_UNIFORMS.uRevR.value = -1;
      this.screenMat.uniforms.uLive.value = smoothstep(0.45, 0.95, t);
    } else {
      REVEAL_UNIFORMS.uRevR.value = 100;
      this.screenMat.uniforms.uLive.value = 0;
    }

    const screenStartPos = new THREE.Vector3(
      this.screenWorldCenter.x,
      this.screenWorldCenter.y,
      this.screenWorldCenter.z + this.screenDistance
    );

    const lerpCam = (a: CamKeyframe, b: CamKeyframe, k: number) => {
      pos.lerpVectors(a.pos, b.pos, k);
      look.lerpVectors(a.look, b.look, k);
      up.lerpVectors(a.up, b.up, k).normalize();
      fov = a.fov + (b.fov - a.fov) * k;
    };

    switch (seg) {
      case "page":
        pos.copy(screenStartPos);
        look.copy(this.screenWorldCenter);
        fov = 44;
        break;
      case "break":
        pos.lerpVectors(screenStartPos, CAMS.office.pos, e);
        look.lerpVectors(this.screenWorldCenter, CAMS.office.look, smoothstep(0.1, 0.7, t));
        fov = 44 + (CAMS.office.fov - 44) * e;
        break;
      case "office":
        lerpCam(CAMS.office, CAMS.officeB, e);
        break;
      case "toTable":
        lerpCam(CAMS.officeB, CAMS.table, e);
        break;
      case "table":
        lerpCam(CAMS.table, CAMS.tableB, e);
        break;
      case "toAbout":
        lerpCam(CAMS.tableB, CAMS.about, e);
        break;
      case "about":
        lerpCam(CAMS.about, CAMS.aboutB, e);
        break;
      case "toPeople":
        lerpCam(CAMS.aboutB, CAMS.people, e);
        break;
      case "people":
      case "toDifferent":
      case "different":
        lerpCam(CAMS.people, CAMS.peopleB, e);
        break;
      case "faves":
        lerpCam(CAMS.faves, CAMS.favesB, e);
        break;
      case "toPro":
        lerpCam(CAMS.favesB, CAMS.pro, e);
        break;
      case "pro":
        lerpCam(CAMS.pro, CAMS.projects, e);
        break;
      case "projects":
        lerpCam(CAMS.projects, CAMS.projectsB, e);
        break;
      case "exit":
        EXIT_SPLINE.getPoint(e, pos);
        look.lerpVectors(CAMS.projectsB.look, CAMS.building.look, e);
        fov = CAMS.projectsB.fov + (CAMS.building.fov - CAMS.projectsB.fov) * e;
        break;
      case "building":
        lerpCam(CAMS.building, CAMS.buildingB, e);
        break;
      case "rise":
        RISE_SPLINE.getPoint(e, pos);
        look.lerpVectors(CAMS.buildingB.look, CAMS.bird.look, e);
        fov = CAMS.buildingB.fov + (CAMS.bird.fov - CAMS.buildingB.fov) * e;
        break;
      case "zoomout":
        lerpCam(CAMS.bird, CAMS.birdB, clamp(t / 0.55, 0, 1));
        if (t > 0.55) {
          const k = smoothstep(0.55, 1, t);
          pos.lerpVectors(CAMS.birdB.pos, EARTH_CAMS.low.pos, k);
          look.lerpVectors(CAMS.birdB.look, EARTH_CAMS.low.look, k);
          up.lerpVectors(Y_UP, EARTH_CAMS.low.up, k).normalize();
          fov = CAMS.birdB.fov + (EARTH_CAMS.low.fov - CAMS.birdB.fov) * k;
        }
        break;
      case "earth": {
        if (t < 0.35) {
          const k = easeInOutCubic(t / 0.35);
          pos.lerpVectors(EARTH_CAMS.low.pos, EARTH_CAMS.high.pos, k);
          look.lerpVectors(EARTH_CAMS.low.look, EARTH_CAMS.high.look, k);
          up.lerpVectors(EARTH_CAMS.low.up, EARTH_CAMS.high.up, k).normalize();
          fov = EARTH_CAMS.low.fov;
        } else if (t < 0.65) {
          const k = easeInOutCubic((t - 0.35) / 0.3);
          pos.lerpVectors(EARTH_CAMS.high.pos, EARTH_CAMS.horizon.pos, k);
          look.lerpVectors(EARTH_CAMS.high.look, EARTH_CAMS.horizon.look, k);
          up.lerpVectors(EARTH_CAMS.high.up, EARTH_CAMS.horizon.up, k).normalize();
          fov = EARTH_CAMS.high.fov + (EARTH_CAMS.horizon.fov - EARTH_CAMS.high.fov) * k;
        } else {
          const k = easeInOutCubic((t - 0.65) / 0.35);
          pos.lerpVectors(EARTH_CAMS.horizon.pos, EARTH_CAMS.far.pos, k);
          look.lerpVectors(EARTH_CAMS.horizon.look, EARTH_CAMS.far.look, k);
          up.lerpVectors(EARTH_CAMS.horizon.up, EARTH_CAMS.far.up, k).normalize();
          fov = EARTH_CAMS.horizon.fov + (EARTH_CAMS.far.fov - EARTH_CAMS.horizon.fov) * k;
        }
        // Apply user drag orbit rotation in earth view
        this.earthGroup.rotation.y = this.earthSpinYaw + tElapsed * 0.04;
        this.earthGroup.rotation.x = clamp(this.earthSpinPitch, -0.5, 0.5);
        break;
      }
      case "loop": {
        pos.lerpVectors(EARTH_CAMS.far.pos, screenStartPos, e);
        look.lerpVectors(EARTH_CAMS.far.look, this.screenWorldCenter, e);
        up.lerpVectors(EARTH_CAMS.far.up, Y_UP, e).normalize();
        fov = EARTH_CAMS.far.fov + (44 - EARTH_CAMS.far.fov) * e;
        break;
      }
    }

    this.camera.position.copy(pos);
    this.camera.up.copy(up);
    this.camera.lookAt(look);
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);
    const t0 = performance.now();
    const dt = this.clock.getDelta();
    const elapsed = this.clock.elapsedTime;

    this.pearlUniforms.value = elapsed;
    this.risoUniforms.uTime.value = elapsed;
    this.starMat.uniforms.uTime.value = elapsed;
    this.screenMat.uniforms.uTime.value = elapsed;
    if (this.earthCloudsMesh) {
      this.earthCloudsMesh.rotation.y += dt * 0.015;
    }
    this.finaleGroup.rotation.y = elapsed * 0.25;

    this.updateCamera(elapsed);

    try {
      this.renderer.render(this.scene, this.camera);
      const stat = (window as unknown as Record<string, { frames: number; drawn: number; max: number }>)
        .__glStat;
      if (stat) {
        stat.frames++;
        stat.drawn++;
        stat.max = Math.max(stat.max, Math.round((performance.now() - t0) * 10) / 10);
      }
    } catch (err) {
      this.callbacks.onFailed("render", String(err));
      this.dispose();
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    this.pointer.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.pointer.y = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    this.risoUniforms.uPtr.value.set(
      (e.clientX / Math.max(1, window.innerWidth)) * 3.5,
      (1 - e.clientY / Math.max(1, window.innerHeight)) * 2.16,
      0.4
    );
    if (this.isDraggingEarth && this.currentSeg === "earth") {
      this.earthSpinYaw += (e.clientX - this.dragStart.x) * 0.005;
      this.earthSpinPitch += (e.clientY - this.dragStart.y) * 0.004;
      this.dragStart = { x: e.clientX, y: e.clientY };
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.currentSeg === "earth") {
      this.isDraggingEarth = true;
      this.dragStart = { x: e.clientX, y: e.clientY };
    }
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const pillHits = this.raycaster.intersectObjects(
      this.pillMeshes.map((p) => p.mesh)
    );
    if (pillHits.length > 0) {
      const hit = this.pillMeshes.find((p) => p.mesh === pillHits[0].object);
      if (hit) this.callbacks.onPillClick(hit.kind);
      return;
    }
    const teamHits = this.raycaster.intersectObjects(this.teamCards);
    if (teamHits.length > 0) {
      const idx = Number(teamHits[0].object.userData.teamIndex ?? 0);
      this.callbacks.onTeamSelect(idx);
    }
  };

  private onPointerUp = (): void => {
    this.isDraggingEarth = false;
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onFailed("lost", "WebGL context lost");
  };

  private bindEvents(): void {
    this.canvas.addEventListener("webglcontextlost", this.onContextLost);
    window.addEventListener("pointermove", this.onPointerMove, { passive: true });
    window.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointerup", this.onPointerUp);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointerup", this.onPointerUp);
    this.renderer.dispose();
  }
}
