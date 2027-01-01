import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { COPY } from "./copy";
import {
  injectReveal,
  makeFoilMaterial,
  makeGrainyMaterial,
  makeLiquidPearlMaterial,
  makeRisoMaterial,
} from "./shaders";

export function makeTextCanvasTexture(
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

function buildWindowedWall(
  w: number,
  h: number,
  thickness: number,
  windows: Array<{ cx: number; cw: number; ch: number; cy: number }>,
  mat: THREE.Material
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(w / 2, h);
  shape.lineTo(-w / 2, h);
  shape.closePath();

  for (const win of windows) {
    const hole = new THREE.Path();
    const x0 = win.cx - win.cw / 2;
    const x1 = win.cx + win.cw / 2;
    const y0 = win.cy - win.ch / 2;
    const y1 = win.cy + win.ch / 2;
    hole.moveTo(x0, y0);
    hole.lineTo(x1, y0);
    hole.lineTo(x1, y1);
    hole.lineTo(x0, y1);
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -thickness / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildBookshelf(
  books: ReadonlyArray<ReadonlyArray<string>>,
  yPos: number,
  matBase: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  const shelfMat = injectReveal(matBase.clone());
  const plank = new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.05, 0.34, 2, 0.01), shelfMat);
  plank.castShadow = true;
  plank.receiveShadow = true;
  group.add(plank);

  const spineColors = [0x6835fc, 0x1c1b25, 0xdcbcb2, 0xa084ff, 0x431db6, 0xf0c9d2];
  let cursorX = -0.92;
  books.forEach(([title], idx) => {
    const bw = 0.055 + (idx % 3) * 0.014;
    const bh = 0.24 + (idx % 4) * 0.028;
    const bd = 0.22;
    const col = spineColors[idx % spineColors.length];
    const tex = makeTextCanvasTexture(128, 512, (ctx) => {
      ctx.fillStyle = `#${col.toString(16).padStart(6, "0")}`;
      ctx.fillRect(0, 0, 128, 512);
      ctx.save();
      ctx.translate(64, 256);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = col === 0xdcbcb2 || col === 0xf0c9d2 ? "#1c1b25" : "#efeaf5";
      ctx.font = "600 22px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(title.slice(0, 20), 0, 0);
      ctx.restore();
    });
    const bookMat = injectReveal(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }));
    const book = new THREE.Mesh(new RoundedBoxGeometry(bw, bh, bd, 2, 0.006), bookMat);
    book.position.set(cursorX + bw / 2, bh / 2 + 0.025, 0);
    book.rotation.z = idx === books.length - 1 ? -0.14 : 0;
    book.castShadow = true;
    group.add(book);
    cursorX += bw + 0.012;
  });
  group.position.set(-2.45, yPos, -4.22);
  return group;
}

export interface BuiltStudio {
  studioGroup: THREE.Group;
  pearlUniforms: { value: number };
  risoUniforms: {
    uTime: { value: number };
    uSize: { value: THREE.Vector2 };
    uPtr: { value: THREE.Vector3 };
    uGlow: { value: number };
  };
  teamCards: THREE.Mesh[];
  pillMeshes: { mesh: THREE.Mesh; kind: "red" | "blue" }[];
  doorLeft: THREE.Mesh;
  doorRight: THREE.Mesh;
  windowGlowMats: THREE.MeshStandardMaterial[];
}

export function buildStudioAndDistrict(hasPrintsImage: boolean): BuiltStudio {
  const studioGroup = new THREE.Group();
  const teamCards: THREE.Mesh[] = [];
  const pillMeshes: { mesh: THREE.Mesh; kind: "red" | "blue" }[] = [];
  const windowGlowMats: THREE.MeshStandardMaterial[] = [];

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

  // Studio floor & ceiling
  const floor = new THREE.Mesh(new THREE.BoxGeometry(12, 0.14, 9), plasterMat);
  floor.position.set(0, -0.07, 0);
  floor.receiveShadow = true;
  studioGroup.add(floor);

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(12, 0.16, 9), plasterMat);
  ceiling.position.set(0, 3.68, 0);
  studioGroup.add(ceiling);

  // Ceiling linear light strips
  const lightStripMat = injectReveal(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xc9b8f0),
      emissiveIntensity: 1.3,
    })
  );
  for (const lz of [-2.2, 0.5, 2.8]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.05, 0.12), lightStripMat);
    strip.position.set(0, 3.57, lz);
    studioGroup.add(strip);
  }

  // Back wall (-Z) & Right wall (+X)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(12, 3.6, 0.2), plasterMat);
  backWall.position.set(0, 1.8, -4.5);
  backWall.receiveShadow = true;
  studioGroup.add(backWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.6, 9), plasterMat);
  rightWall.position.set(6.0, 1.8, 0);
  rightWall.receiveShadow = true;
  studioGroup.add(rightWall);

  // Windowed Left Wall (-X) & Front Wall (+Z) matching FAVE's 3-window apertures
  const leftWall = buildWindowedWall(
    9,
    3.6,
    0.2,
    [-2.55, 0.1, 2.75].map((z) => ({ cx: z, cw: 1.25, ch: 2.6, cy: 1.8 })),
    plasterMat
  );
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-6.0, 0, 0);
  studioGroup.add(leftWall);

  const frontWall = buildWindowedWall(
    12,
    3.6,
    0.2,
    [
      { cx: -4.2, cw: 2.4, ch: 2.6, cy: 1.8 },
      { cx: 0, cw: 2.8, ch: 3.1, cy: 1.55 },
      { cx: 4.2, cw: 2.4, ch: 2.6, cy: 1.8 },
    ],
    plasterMat
  );
  frontWall.position.set(0, 0, 4.5);
  studioGroup.add(frontWall);

  // Sliding glass entrance doors at center aperture (z=4.5)
  const doorGlassMat = injectReveal(
    new THREE.MeshPhysicalMaterial({
      color: 0xa084ff,
      roughness: 0.08,
      metalness: 0.1,
      transmission: 0.55,
      transparent: true,
      opacity: 0.5,
    })
  );
  const doorLeft = new THREE.Mesh(new THREE.BoxGeometry(1.38, 3.05, 0.04), doorGlassMat);
  doorLeft.position.set(-0.69, 1.525, 4.5);
  const doorRight = new THREE.Mesh(new THREE.BoxGeometry(1.38, 3.05, 0.04), doorGlassMat);
  doorRight.position.set(0.69, 1.525, 4.5);
  studioGroup.add(doorLeft, doorRight);

  // Studio Desk (J: x=0.2, z=0.9, w=3.4, d=1.15, y=0.75)
  const deskTop = new THREE.Mesh(
    new RoundedBoxGeometry(3.4, 0.08, 1.15, 3, 0.02),
    deskMat
  );
  deskTop.position.set(0.2, 0.71, 0.9);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  studioGroup.add(deskTop);

  for (const lx of [-1.35, 1.75]) {
    for (const lz of [0.42, 1.38]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.7, 12), inkMat);
      leg.position.set(lx, 0.35, lz);
      studioGroup.add(leg);
    }
  }

  // Table books on right side of desk
  const tableBooks = buildBookshelf(COPY.BOOKS.table, 0.75, deskMat);
  tableBooks.position.set(1.25, 0.75, 0.85);
  tableBooks.scale.set(0.55, 0.85, 0.85);
  studioGroup.add(tableBooks);

  // Red & Blue Matrix Pills on Desk
  const redPill = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.022, 0.045, 8, 16),
    injectReveal(
      new THREE.MeshPhysicalMaterial({ color: 0xd92b4b, roughness: 0.12, clearcoat: 1 })
    )
  );
  redPill.position.set(-0.95, 0.77, 0.72);
  redPill.rotation.z = Math.PI / 2;
  redPill.rotation.y = 0.35;
  studioGroup.add(redPill);
  pillMeshes.push({ mesh: redPill, kind: "red" });

  const bluePill = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.022, 0.045, 8, 16),
    injectReveal(
      new THREE.MeshPhysicalMaterial({ color: 0x397bff, roughness: 0.12, clearcoat: 1 })
    )
  );
  bluePill.position.set(-1.12, 0.77, 0.82);
  bluePill.rotation.z = Math.PI / 2;
  bluePill.rotation.y = -0.45;
  studioGroup.add(bluePill);
  pillMeshes.push({ mesh: bluePill, kind: "blue" });

  // About Milestone Plaque + 2-tier Bookshelf
  const aboutTex = makeTextCanvasTexture(1024, 640, (ctx) => {
    ctx.fillStyle = "#1a0f45";
    ctx.fillRect(0, 0, 1024, 640);
    ctx.strokeStyle = "#6835fc";
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, 984, 600);
    ctx.fillStyle = "#a084ff";
    ctx.font = "600 26px monospace";
    ctx.fillText("NAVISTARA GROUPS · COIMBATORE, TAMIL NADU", 64, 92);
    ctx.fillStyle = "#efeaf5";
    ctx.font = "700 62px sans-serif";
    ctx.fillText("2025   ·   20 NIC   ·   2026", 64, 205);
    ctx.fillStyle = "#c9b8f0";
    ctx.font = "400 28px sans-serif";
    ctx.fillText("UDYAM-TN-23-0073293 · Micro Enterprise", 64, 290);
    ctx.fillText("Coimbatore, Tamil Nadu, India", 64, 340);
    ctx.fillStyle = "#ffffff";
    ctx.font = "italic 34px Georgia, serif";
    ctx.fillText("Technologies  ·  Visuals  ·  Logistics", 64, 460);
  });
  const aboutBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 1.44),
    injectReveal(new THREE.MeshBasicMaterial({ map: aboutTex }))
  );
  aboutBoard.position.set(-2.45, 2.25, -4.36);
  studioGroup.add(aboutBoard);
  studioGroup.add(buildBookshelf(COPY.BOOKS.high, 1.18, deskMat));
  studioGroup.add(buildBookshelf(COPY.BOOKS.low, 0.72, deskMat));

  // Philosophy Monument (Golden-Ratio Frame + Liquid Pearl Orb)
  const pearl = makeLiquidPearlMaterial();
  const philoGroup = new THREE.Group();
  philoGroup.position.set(-1.55, 0, -3.55);
  philoGroup.rotation.y = 0.12;
  const basePlinth = new THREE.Mesh(
    new RoundedBoxGeometry(2.1, 0.14, 0.6, 2, 0.02),
    plasterMat
  );
  basePlinth.position.set(0, 0.07, 0);
  const frameL = new THREE.Mesh(new RoundedBoxGeometry(0.16, 2.7, 0.16, 2, 0.015), violetMat);
  frameL.position.set(-0.85, 1.49, 0);
  const frameR = new THREE.Mesh(new RoundedBoxGeometry(0.16, 2.7, 0.16, 2, 0.015), violetMat);
  frameR.position.set(0.85, 1.49, 0);
  const frameTop = new THREE.Mesh(new RoundedBoxGeometry(1.86, 0.16, 0.16, 2, 0.015), violetMat);
  frameTop.position.set(0, 2.8, 0);
  const pearlMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 72), pearl.mat);
  pearlMesh.position.set(0.05, 1.55, 0.05);
  pearlMesh.castShadow = true;
  philoGroup.add(basePlinth, frameL, frameR, frameTop, pearlMesh);
  studioGroup.add(philoGroup);

  // Team Stage + Foil Holographic Portraits (NAVEEN & Akshay)
  const stage = new THREE.Mesh(new RoundedBoxGeometry(3.05, 0.3, 2.3, 2, 0.02), deskMat);
  stage.position.set(4.47, 0.15, -3.35);
  stage.receiveShadow = true;
  studioGroup.add(stage);

  const texLoader = new THREE.TextureLoader();
  COPY.TEAM.forEach((member, idx) => {
    const tex = texLoader.load(member.photo);
    tex.colorSpace = THREE.SRGBColorSpace;
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.35), makeFoilMaterial(tex));
    card.position.set(3.45 + idx * 1.15, 1.15, -3.35);
    card.rotation.y = -0.45;
    card.userData = { teamIndex: idx };
    studioGroup.add(card);
    teamCards.push(card);
  });

  // Projects Wall Screen (JORA & Navistara Visuals)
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
      const words = p.subtitle.split(" ");
      let l1 = "";
      let l2 = "";
      for (const w of words) {
        if ((l1 + " " + w).trim().length <= 30) l1 = (l1 + " " + w).trim();
        else l2 = (l2 + " " + w).trim();
      }
      ctx.fillText(l1, x + 36, 318);
      if (l2) ctx.fillText(l2.slice(0, 32), x + 36, 348);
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
  studioGroup.add(projScreen);

  // Risograph Memory Wall on Right Wall (+X)
  const printsTex = hasPrintsImage ? texLoader.load("/images/studio-prints.jpg") : null;
  if (printsTex) printsTex.colorSpace = THREE.SRGBColorSpace;
  const riso = makeRisoMaterial([3.5, 2.16], printsTex);
  const risoWall = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 2.16), riso.mat);
  risoWall.position.set(5.88, 1.95, 0.35);
  risoWall.rotation.y = -Math.PI / 2;
  studioGroup.add(risoWall);

  // 4-Story Navistara Corporate Building Exterior (12.6m x 9.6m, height 16.7m)
  const brickMat = makeGrainyMaterial(
    new THREE.MeshStandardMaterial({ color: 0xdcbcb2, roughness: 0.85 }),
    1,
    1.0,
    1
  );
  const towerUpper = new THREE.Mesh(new RoundedBoxGeometry(12.6, 12.8, 9.6, 2, 0.08), brickMat);
  towerUpper.position.set(0, 10.3, 0);
  towerUpper.castShadow = true;
  studioGroup.add(towerUpper);

  // Lit 3x4 upper floor windows on front & sides
  for (let floor = 0; floor < 4; floor++) {
    const wy = 5.4 + floor * 3.0;
    for (const wx of [-4.2, 0, 4.2]) {
      const winMat = injectReveal(
        new THREE.MeshStandardMaterial({
          color: 0x22145a,
          emissive: new THREE.Color(floor % 2 === 0 ? 0x6835fc : 0xa084ff),
          emissiveIntensity: 0.75,
          roughness: 0.12,
        })
      );
      windowGlowMats.push(winMat);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.65), winMat);
      win.position.set(wx, wy, 4.82);
      studioGroup.add(win);
    }
  }

  // Rooftop Navistara Sign
  const signTex = makeTextCanvasTexture(1024, 256, (ctx) => {
    ctx.fillStyle = "#1a0f45";
    ctx.fillRect(0, 0, 1024, 256);
    ctx.fillStyle = "#efeaf5";
    ctx.font = "700 66px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("NAVISTARA GROUPS", 512, 125);
    ctx.fillStyle = "#a084ff";
    ctx.font = "500 26px monospace";
    ctx.fillText("COIMBATORE · TAMIL NADU · INDIA", 512, 190);
  });
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 2.1),
    injectReveal(new THREE.MeshBasicMaterial({ map: signTex }))
  );
  signMesh.position.set(0, 17.8, 4.82);
  studioGroup.add(signMesh);

  // Coimbatore City Blocks + Noyyal River & Bridge
  const cityMat = makeGrainyMaterial(
    new THREE.MeshStandardMaterial({ color: 0xc9b8f0, roughness: 0.9 }),
    0.8,
    0.25,
    0,
    false
  );
  const cityGeo = new THREE.BoxGeometry(1, 1, 1);
  const cityInst = new THREE.InstancedMesh(cityGeo, cityMat, 110);
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let gx = -5; gx <= 5 && idx < 110; gx++) {
    for (let gz = -5; gz <= 5 && idx < 110; gz++) {
      if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) continue;
      if (gz === -5) continue; // reserve river corridor
      const h = 8 + ((Math.abs(gx * 17 + gz * 31) % 7) * 5.5);
      dummy.position.set(gx * 34, h / 2, gz * 34);
      dummy.scale.set(20, h, 20);
      dummy.updateMatrix();
      cityInst.setMatrixAt(idx++, dummy.matrix);
    }
  }
  cityInst.count = idx;
  studioGroup.add(cityInst);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 600),
    makeGrainyMaterial(
      new THREE.MeshStandardMaterial({ color: 0x22145a, roughness: 0.95 }),
      0.6,
      0.08,
      0,
      false
    )
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.15;
  studioGroup.add(ground);

  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 56),
    new THREE.MeshStandardMaterial({ color: 0x431db6, roughness: 0.14, metalness: 0.68 })
  );
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, -0.04, -185);
  studioGroup.add(river);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(12, 0.8, 62), plasterMat);
  bridge.position.set(0, 1.1, -185);
  studioGroup.add(bridge);

  return {
    studioGroup,
    pearlUniforms: pearl.uTime,
    risoUniforms: riso.uniforms,
    teamCards,
    pillMeshes,
    doorLeft,
    doorRight,
    windowGlowMats,
  };
}
