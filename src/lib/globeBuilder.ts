import * as THREE from "three";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import worldLand from "world-atlas/land-110m.json";
import { COPY, latLonToVec3 } from "./copy";

const EARTH_RADIUS = 10;

/**
 * Builds FAVE-style stylized vector & atmospheric Earth globe from TopoJSON
 * world land polygons (world-atlas/land-110m.json), with glowing coastlines,
 * subtle dot-grid ocean surface, Coimbatore/Tamil Nadu/India beacon ring,
 * and great-circle orbital arcs.
 */
export function buildStylizedGlobe(starMat: THREE.ShaderMaterial): {
  group: THREE.Group;
  coimbatorePin: THREE.Group;
  orbitPaths: THREE.Line[];
} {
  const group = new THREE.Group();

  // 1. Deep night-violet ocean sphere with Fresnel atmospheric rim shader
  const oceanMat = new THREE.ShaderMaterial({
    uniforms: {
      uDeep: { value: new THREE.Color(0x0c0726) },
      uMid: { value: new THREE.Color(0x1a0f45) },
      uRim: { value: new THREE.Color(0x6835fc) },
      uHalo: { value: new THREE.Color(0xa084ff) },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalW = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uDeep, uMid, uRim, uHalo;
      varying vec3 vNormalW, vViewDir;
      void main() {
        float nv = clamp(dot(normalize(vNormalW), normalize(vViewDir)), 0.0, 1.0);
        float rim = pow(1.0 - nv, 2.4);
        vec3 col = mix(uMid, uDeep, 1.0 - nv * 0.7);
        col += mix(uRim, uHalo, rim) * rim * 1.15;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const oceanSphere = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_RADIUS, 64, 64),
    oceanMat
  );
  group.add(oceanSphere);

  // 2. Backside outer atmosphere halo
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0x6835fc) },
    },
    vertexShader: `
      varying vec3 vN, vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec3 vN, vV;
      void main() {
        float f = pow(clamp(0.75 - dot(vN, vV), 0.0, 1.0), 3.2);
        gl_FragColor = vec4(uColor * 1.4, f * 0.65);
      }
    `,
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS + 0.65, 48, 48), haloMat));

  // 3. Latitude / Longitude subtle graticule wireframe
  const gratVerts: number[] = [];
  for (let lat = -60; lat <= 60; lat += 30) {
    for (let lng = -180; lng < 180; lng += 6) {
      gratVerts.push(...latLonToVec3(lat, lng, EARTH_RADIUS + 0.015));
      gratVerts.push(...latLonToVec3(lat, lng + 6, EARTH_RADIUS + 0.015));
    }
  }
  for (let lng = -180; lng < 180; lng += 30) {
    for (let lat = -84; lat < 84; lat += 6) {
      gratVerts.push(...latLonToVec3(lat, lng, EARTH_RADIUS + 0.015));
      gratVerts.push(...latLonToVec3(lat + 6, lng, EARTH_RADIUS + 0.015));
    }
  }
  const gratGeo = new THREE.BufferGeometry();
  gratGeo.setAttribute("position", new THREE.Float32BufferAttribute(gratVerts, 3));
  group.add(
    new THREE.LineSegments(
      gratGeo,
      new THREE.LineBasicMaterial({
        color: 0x431db6,
        transparent: true,
        opacity: 0.28,
      })
    )
  );

  // 4. TopoJSON World Land Coastlines + Land Dot Lattice
  const topo = worldLand as unknown as Topology<{ land: GeometryCollection }>;
  const landGeo = feature(topo, topo.objects.land);
  const coastVerts: number[] = [];
  const landDotVerts: number[] = [];

  const addRing = (ring: number[][]) => {
    for (let i = 0; i < ring.length - 1; i++) {
      const [lng1, lat1] = ring[i];
      const [lng2, lat2] = ring[i + 1];
      coastVerts.push(...latLonToVec3(lat1, lng1, EARTH_RADIUS + 0.035));
      coastVerts.push(...latLonToVec3(lat2, lng2, EARTH_RADIUS + 0.035));
      if (i % 2 === 0) {
        landDotVerts.push(...latLonToVec3(lat1, lng1, EARTH_RADIUS + 0.04));
      }
    }
  };

  for (const feat of landGeo.features) {
    const g = feat.geometry;
    if (g.type === "Polygon") {
      g.coordinates.forEach(addRing);
    } else if (g.type === "MultiPolygon") {
      g.coordinates.forEach((poly) => poly.forEach(addRing));
    }
  }

  const coastGeo = new THREE.BufferGeometry();
  coastGeo.setAttribute("position", new THREE.Float32BufferAttribute(coastVerts, 3));
  group.add(
    new THREE.LineSegments(
      coastGeo,
      new THREE.LineBasicMaterial({
        color: 0xa084ff,
        transparent: true,
        opacity: 0.82,
      })
    )
  );

  const dotsGeo = new THREE.BufferGeometry();
  dotsGeo.setAttribute("position", new THREE.Float32BufferAttribute(landDotVerts, 3));
  group.add(
    new THREE.Points(
      dotsGeo,
      new THREE.PointsMaterial({
        color: 0xefeaf5,
        size: 0.14,
        transparent: true,
        opacity: 0.72,
      })
    )
  );

  // 5. Coimbatore, Tamil Nadu, India glowing ring beacon
  const coimbatorePin = new THREE.Group();
  const cPos = new THREE.Vector3(...latLonToVec3(COPY.SITE.lat, COPY.SITE.lng, EARTH_RADIUS + 0.08));
  coimbatorePin.position.copy(cPos);
  coimbatorePin.lookAt(cPos.clone().multiplyScalar(2));

  const coreDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  const pulseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.31, 32),
    new THREE.MeshBasicMaterial({
      color: 0xa084ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    })
  );
  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.49, 32),
    new THREE.MeshBasicMaterial({
      color: 0x6835fc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.6,
    })
  );
  coimbatorePin.add(coreDot, pulseRing, outerRing);
  group.add(coimbatorePin);

  // 6. Great-circle orbital arcs radiating from Coimbatore to global hubs
  const hubs: Array<[number, number]> = [
    [13.0827, 80.2707], // Chennai
    [28.6139, 77.209],  // New Delhi
    [37.514, 127.023],  // Seoul
    [51.507, -0.128],   // London
    [1.3521, 103.8198], // Singapore
  ];
  const orbitPaths: THREE.Line[] = [];
  const originV = new THREE.Vector3(...latLonToVec3(COPY.SITE.lat, COPY.SITE.lng, 1)).normalize();

  for (const [hLat, hLng] of hubs) {
    const destV = new THREE.Vector3(...latLonToVec3(hLat, hLng, 1)).normalize();
    const arcPts: THREE.Vector3[] = [];
    const steps = 36;
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const v = new THREE.Vector3().lerpVectors(originV, destV, k).normalize();
      const lift = Math.sin(k * Math.PI) * 1.45;
      arcPts.push(v.multiplyScalar(EARTH_RADIUS + 0.08 + lift));
    }
    const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
    const arcLine = new THREE.Line(
      arcGeo,
      new THREE.LineBasicMaterial({
        color: 0xa084ff,
        transparent: true,
        opacity: 0.65,
      })
    );
    group.add(arcLine);
    orbitPaths.push(arcLine);
  }

  // 7. Outer orbital rings
  for (const [tiltX, tiltZ, rad] of [
    [0.42, 0.25, EARTH_RADIUS + 2.2],
    [-0.3, 0.65, EARTH_RADIUS + 3.4],
  ]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(rad, 0.024, 12, 120),
      new THREE.MeshBasicMaterial({
        color: 0xa084ff,
        transparent: true,
        opacity: 0.42,
      })
    );
    ring.rotation.set(tiltX, 0, tiltZ);
    group.add(ring);
  }

  // 8. Twinkling starfield
  const starCount = 800;
  const pos = new Float32Array(starCount * 3);
  const aS = new Float32Array(starCount * 2);
  for (let i = 0; i < starCount; i++) {
    const u = 2 * Math.random() - 1;
    const th = 6.283 * Math.random();
    const s = Math.sqrt(1 - u * u);
    const r = 120 + 280 * Math.random();
    pos.set([s * Math.cos(th) * r, u * r, s * Math.sin(th) * r], i * 3);
    aS.set([6.283 * Math.random(), 0.8 + 2.4 * Math.pow(Math.random(), 3)], i * 2);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  starGeo.setAttribute("aS", new THREE.BufferAttribute(aS, 2));
  group.add(new THREE.Points(starGeo, starMat));

  return { group, coimbatorePin, orbitPaths };
}
