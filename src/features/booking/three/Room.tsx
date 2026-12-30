// @ts-nocheck -- ported from the supplied sky-cinemas-3d-seats module
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { AUDITORIUM } from './layout';
import { SKY } from './theme';

function makeScreenTexture() {
  const w = 2048;
  const h = Math.round(w / (AUDITORIUM.screen.width / AUDITORIUM.screen.height));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const bg = ctx.createRadialGradient(w / 2, h * 0.55, h * 0.05, w / 2, h / 2, w * 0.6);
  bg.addColorStop(0, '#2c6fb3');
  bg.addColorStop(0.45, '#15365F');
  bg.addColorStop(1, '#081426');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  // soft horizon glow
  const glow = ctx.createLinearGradient(0, h * 0.62, 0, h);
  glow.addColorStop(0, 'rgba(214,184,117,0)');
  glow.addColorStop(1, 'rgba(214,184,117,0.22)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F4E6BF';
  ctx.font = `600 ${Math.round(h * 0.2)}px Georgia, "Times New Roman", serif`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(h * 0.03)}px`;
  ctx.fillText('SKY CINEMAS', w / 2, h * 0.46);
  ctx.fillStyle = '#A9C9E8';
  ctx.font = `500 ${Math.round(h * 0.052)}px Arial, sans-serif`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(h * 0.02)}px`;
  ctx.fillText('PREMIUM LARGE FORMAT', w / 2, h * 0.64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeLabelTexture(text) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(8,20,38,0.0)';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#A9C9E8';
  ctx.font = '600 84px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function Screen() {
  const { width, height, bottom, curveRadius } = AUDITORIUM.screen;
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(width, height, 64, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      // edges bend gently towards the audience
      pos.setZ(i, curveRadius - Math.sqrt(curveRadius * curveRadius - x * x));
    }
    g.computeVertexNormals();
    return g;
  }, [width, height, curveRadius]);
  const texture = useMemo(makeScreenTexture, []);
  useEffect(() => () => { geometry.dispose(); texture.dispose(); }, [geometry, texture]);

  return (
    <group position={[0, bottom + height / 2, 0]}>
      <mesh position={[0, 0, -0.18]}>
        <boxGeometry args={[width + 1.1, height + 0.9, 0.2]} />
        <meshStandardMaterial color="#02060d" roughness={0.9} />
      </mesh>
      <mesh geometry={geometry} position={[0, 0, 0]}>
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Platforms({ rowsMeta }) {
  const { hall, rows } = AUDITORIUM;
  const width = hall.halfWidth * 2 - 0.02;
  const last = rowsMeta[rowsMeta.length - 1];
  const stripRef = useRef();

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    rowsMeta.forEach((r, i) => {
      dummy.position.set(0, r.y - 0.03, r.z - rows.pitch / 2 + 0.02);
      dummy.updateMatrix();
      stripRef.current.setMatrixAt(i, dummy.matrix);
    });
    stripRef.current.instanceMatrix.needsUpdate = true;
  }, [rowsMeta, rows.pitch]);

  const backDepth = hall.backZ - (last.z + rows.pitch / 2);

  return (
    <group>
      {/* floor in front of the first row */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, (hall.frontZ + rowsMeta[0].z - rows.pitch / 2) / 2]} receiveShadow>
        <planeGeometry args={[width, rowsMeta[0].z - rows.pitch / 2 - hall.frontZ]} />
        <meshStandardMaterial color="#0c1c36" roughness={0.9} />
      </mesh>
      {rowsMeta.map((r) => (
        <mesh key={r.row} position={[0, r.y - (r.y + 0.2) / 2, r.z]} receiveShadow>
          <boxGeometry args={[width, r.y + 0.2, rows.pitch]} />
          <meshStandardMaterial color={r.index % 2 ? '#0e2140' : '#0f2444'} roughness={0.92} />
        </mesh>
      ))}
      {/* walkway behind the last row */}
      <mesh position={[0, last.y - (last.y + 0.2) / 2, last.z + rows.pitch / 2 + backDepth / 2]} receiveShadow>
        <boxGeometry args={[width, last.y + 0.2, backDepth]} />
        <meshStandardMaterial color="#0c1c36" roughness={0.92} />
      </mesh>
      {/* LED step lights on each riser */}
      <instancedMesh ref={stripRef} args={[null, null, rowsMeta.length]}>
        <boxGeometry args={[width - 0.6, 0.04, 0.03]} />
        <meshBasicMaterial color="#3f94e6" toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

function Walls() {
  const { hall } = AUDITORIUM;
  const depth = hall.backZ - hall.frontZ;
  const slats = useRef();
  const baffles = useRef();
  const count = Math.floor((depth - 3) / 0.95);

  useLayoutEffect(() => {
    const d = new THREE.Object3D();
    let i = 0;
    for (const side of [-1, 1]) {
      for (let k = 0; k < count; k++) {
        d.position.set(side * (hall.halfWidth - 0.08), 4.3, hall.frontZ + 1.6 + k * 0.95);
        d.updateMatrix();
        slats.current.setMatrixAt(i++, d.matrix);
      }
    }
    slats.current.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < 8; k++) {
      d.position.set(0, hall.height - 0.35, hall.frontZ + 2 + k * 2.6);
      d.updateMatrix();
      baffles.current.setMatrixAt(k, d.matrix);
    }
    baffles.current.instanceMatrix.needsUpdate = true;
  }, [count, hall]);

  return (
    <group>
      {/* Shell: inner faces only. Seen from outside the back wall and ceiling are culled, giving a cutaway. */}
      <mesh position={[0, hall.height / 2, (hall.frontZ + hall.backZ) / 2]} receiveShadow>
        <boxGeometry args={[hall.halfWidth * 2, hall.height, depth]} />
        {/* +x, -x, +y, -y, +z, -z */}
        <meshStandardMaterial attach="material-0" color="#0c1f3c" side={THREE.BackSide} roughness={0.95} />
        <meshStandardMaterial attach="material-1" color="#0c1f3c" side={THREE.BackSide} roughness={0.95} />
        <meshStandardMaterial attach="material-2" color="#0a1830" side={THREE.BackSide} roughness={1} />
        <meshStandardMaterial attach="material-3" color="#0a1830" side={THREE.BackSide} roughness={1} />
        <meshStandardMaterial attach="material-4" color="#0d2140" side={THREE.BackSide} roughness={0.95} />
        <meshStandardMaterial attach="material-5" color="#050c18" side={THREE.BackSide} roughness={0.95} />
      </mesh>
      {/* acoustic wall slats */}
      <instancedMesh ref={slats} args={[null, null, count * 2]} castShadow={false}>
        <boxGeometry args={[0.12, 7.2, 0.5]} />
        <meshStandardMaterial color="#13294d" roughness={0.8} metalness={0.05} />
      </instancedMesh>
      {/* LED wall-wash lines */}
      {[-1, 1].flatMap((s) =>
        [0.5, 8.4].map((y) => (
          <mesh key={`${s}${y}`} position={[s * (hall.halfWidth - 0.04), y, (hall.frontZ + hall.backZ) / 2]}>
            <boxGeometry args={[0.04, 0.05, depth - 0.2]} />
            <meshBasicMaterial color={SKY.interactive} toneMapped={false} />
          </mesh>
        )),
      )}
      {/* ceiling baffles */}
      <instancedMesh ref={baffles} args={[null, null, 8]}>
        <boxGeometry args={[hall.halfWidth * 2 - 0.4, 0.5, 0.35]} />
        <meshStandardMaterial color="#0b1a31" roughness={0.9} />
      </instancedMesh>
    </group>
  );
}

function RowLabels({ rowsMeta, seats }) {
  const textures = useMemo(() => Object.fromEntries(rowsMeta.map((r) => [r.row, makeLabelTexture(r.row)])), [rowsMeta]);
  useEffect(() => () => Object.values(textures).forEach((t) => t.dispose()), [textures]);
  // place labels just outside the first/last seat of each row
  const ends = useMemo(() => {
    const m = {};
    for (const s of seats) {
      const e = (m[s.row] ??= { min: s, max: s });
      if (s.x < e.min.x) e.min = s;
      if (s.x > e.max.x) e.max = s;
    }
    return m;
  }, [seats]);
  return (
    <group>
      {rowsMeta.flatMap((r) =>
        [ends[r.row].min, ends[r.row].max].map((s, i) => (
          <sprite key={`${r.row}${i}`} position={[s.x + (i ? 0.75 : -0.75), r.y + 0.5, s.z]} scale={[0.55, 0.55, 1]}>
            <spriteMaterial map={textures[r.row]} transparent depthWrite={false} />
          </sprite>
        )),
      )}
    </group>
  );
}

export const Room = memo(function Room({ rowsMeta, seats }) {
  return (
    <group>
      <Screen />
      <Platforms rowsMeta={rowsMeta} />
      <Walls />
      <RowLabels rowsMeta={rowsMeta} seats={seats} />
    </group>
  );
});
