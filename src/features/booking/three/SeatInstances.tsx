// @ts-nocheck -- ported from the supplied sky-cinemas-3d-seats module
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SEAT_COLORS, CATEGORY_META, formatKWD } from './theme';

// One shared geometry per seat part, instanced across every seat.
// Local space: origin at floor centre of the seat, seat faces -z.
const PARTS = {
  cushion: { pos: [0, 0.43, -0.02], rot: [0, 0, 0] },
  back: { pos: [0, 0.86, 0.26], rot: [0.2, 0, 0] },
  pillow: { pos: [0, 1.0, 0.16], rot: [0.2, 0, 0] },
  base: { pos: [0, 0.18, 0.06], rot: [0, 0, 0] },
  foot: { pos: [0, 0.3, -0.5], rot: [-0.5, 0, 0] },
  armL: { pos: [-0.31, 0.55, -0.02], rot: [0, 0, 0] },
  armR: { pos: [0.31, 0.55, -0.02], rot: [0, 0, 0] },
  woodL: { pos: [-0.31, 0.715, -0.02], rot: [0, 0, 0] },
  woodR: { pos: [0.31, 0.715, -0.02], rot: [0, 0, 0] },
  lampL: { pos: [-0.31, 0.77, -0.24], rot: [0, 0, 0] },
  lampR: { pos: [0.31, 0.77, -0.24], rot: [0, 0, 0] },
};

const HOVER_LIFT = 0.07;
const SELECTED_LIFT = 0.03;
const DARK = new THREE.Color('#141c2b');
const WOOD = new THREE.Color('#8c5b36');
const LAMP = new THREE.Color('#ffd9a0');
// Leather body colour per seat; the pillow carries the status colour.
const bodyColor = (seat) =>
  seat.status === 'booked'
    ? '#23242c'
    : seat.status === 'unavailable'
      ? '#33353d'
      : seat.category === 'vip'
        ? '#7a5240'
        : seat.category === 'family'
          ? '#6b5a2a'
          : '#35496e';

const statusColor = (seat) =>
  seat.status === 'booked'
    ? SEAT_COLORS.booked
    : seat.status === 'unavailable'
      ? SEAT_COLORS.unavailable
      : seat.category === 'vip'
        ? SEAT_COLORS.vip
        : seat.category === 'family'
          ? SEAT_COLORS.family
          : SEAT_COLORS.available;

function SeatInstancesImpl({ seats, selectedIds, onToggleSeat, hideMarkerId, reducedMotion, maxSeats }) {
  const gl = useThree((s) => s.gl);
  const N = seats.length;
  const cushionRef = useRef();
  const backRef = useRef();
  const pillowRef = useRef();
  const footRef = useRef();
  const woodRef = useRef();
  const lampRef = useRef();
  const baseRef = useRef();
  const armRef = useRef();
  const markerRef = useRef();

  const [hovered, setHovered] = useState(null); // seat index, drives the tooltip only
  const hoverRef = useRef(-1);
  const tipTimer = useRef();
  const selectedRef = useRef(new Set());
  const reduced = useRef(reducedMotion);
  reduced.current = reducedMotion;

  const geo = useMemo(
    () => ({
      cushion: new RoundedBoxGeometry(0.56, 0.15, 0.56, 3, 0.05),
      back: new RoundedBoxGeometry(0.58, 0.68, 0.16, 3, 0.06),
      pillow: new RoundedBoxGeometry(0.38, 0.26, 0.1, 3, 0.05),
      foot: new RoundedBoxGeometry(0.5, 0.1, 0.44, 3, 0.04),
      base: new THREE.BoxGeometry(0.14, 0.36, 0.34),
      arm: new RoundedBoxGeometry(0.1, 0.3, 0.62, 2, 0.035),
      wood: new THREE.BoxGeometry(0.08, 0.03, 0.5),
      lamp: new THREE.BoxGeometry(0.07, 0.07, 0.07),
      marker: new THREE.ConeGeometry(0.17, 0.36, 20),
    }),
    [],
  );
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);

  // precomputed part matrices
  const partMats = useMemo(() => {
    const o = new THREE.Object3D();
    return Object.fromEntries(
      Object.entries(PARTS).map(([k, p]) => {
        o.position.set(...p.pos);
        o.rotation.set(...p.rot);
        o.updateMatrix();
        return [k, o.matrix.clone()];
      }),
    );
  }, []);

  // per-seat animated state
  const anim = useMemo(
    () => ({
      rgb: new Float32Array(N * 3),
      lift: new Float32Array(N),
      baseColors: seats.map((s) => new THREE.Color(statusColor(s))),
    }),
    [seats, N],
  );

  const tmp = useMemo(
    () => ({
      seatM: new THREE.Matrix4(),
      m: new THREE.Matrix4(),
      pos: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      euler: new THREE.Euler(),
      scale: new THREE.Vector3(1, 1, 1),
      up: new THREE.Vector3(0, 1, 0),
      c: new THREE.Color(),
      zero: new THREE.Matrix4().makeScale(0, 0, 0),
      white: new THREE.Color('#ffffff'),
      gold: new THREE.Color(SEAT_COLORS.selected),
      t: [0, 0, 0],
    }),
    [],
  );

  const writeSeat = (i) => {
    const s = seats[i];
    tmp.pos.set(s.x, s.y + anim.lift[i], s.z);
    tmp.quat.setFromAxisAngle(tmp.up, s.yaw);
    tmp.seatM.compose(tmp.pos, tmp.quat, tmp.scale);
    cushionRef.current.setMatrixAt(i, tmp.m.multiplyMatrices(tmp.seatM, partMats.cushion));
    backRef.current.setMatrixAt(i, tmp.m.multiplyMatrices(tmp.seatM, partMats.back));
    baseRef.current.setMatrixAt(i, tmp.m.multiplyMatrices(tmp.seatM, partMats.base));
    pillowRef.current.setMatrixAt(i, tmp.m.multiplyMatrices(tmp.seatM, partMats.pillow));
    footRef.current.setMatrixAt(i, tmp.m.multiplyMatrices(tmp.seatM, partMats.foot));
    armRef.current.setMatrixAt(i * 2, tmp.m.multiplyMatrices(tmp.seatM, partMats.armL));
    armRef.current.setMatrixAt(i * 2 + 1, tmp.m.multiplyMatrices(tmp.seatM, partMats.armR));
    const vip = s.category === 'vip';
    woodRef.current.setMatrixAt(i * 2, vip ? tmp.m.multiplyMatrices(tmp.seatM, partMats.woodL) : tmp.zero);
    woodRef.current.setMatrixAt(i * 2 + 1, vip ? tmp.m.multiplyMatrices(tmp.seatM, partMats.woodR) : tmp.zero);
    lampRef.current.setMatrixAt(i * 2, vip ? tmp.m.multiplyMatrices(tmp.seatM, partMats.lampL) : tmp.zero);
    lampRef.current.setMatrixAt(i * 2 + 1, vip ? tmp.m.multiplyMatrices(tmp.seatM, partMats.lampR) : tmp.zero);
  };

  const targetColor = (i, out) => {
    const s = seats[i];
    const selected = selectedRef.current.has(s.id);
    const available = s.status === 'available';
    if (selected) {
      out.copy(tmp.gold).multiplyScalar(1.7); // >1 so it stays champagne after ACES tone mapping
    } else {
      out.copy(anim.baseColors[i]);
      if (hoverRef.current === i && available) out.lerp(tmp.white, 0.28);
      if (!available) out.multiplyScalar(s.status === 'booked' ? 0.9 : 0.8);
    }
    return out;
  };

  // initial write, no animation
  useLayoutEffect(() => {
    selectedRef.current = new Set(selectedIds);
    for (let i = 0; i < N; i++) {
      targetColor(i, tmp.c);
      anim.rgb[i * 3] = tmp.c.r;
      anim.rgb[i * 3 + 1] = tmp.c.g;
      anim.rgb[i * 3 + 2] = tmp.c.b;
      pillowRef.current.setColorAt(i, tmp.c);
      const body = new THREE.Color(bodyColor(seats[i]));
      for (const r of [cushionRef, backRef, footRef]) r.current.setColorAt(i, body);
      baseRef.current.setColorAt(i, DARK);
      armRef.current.setColorAt(i * 2, body);
      armRef.current.setColorAt(i * 2 + 1, body);
      woodRef.current.setColorAt(i * 2, WOOD);
      woodRef.current.setColorAt(i * 2 + 1, WOOD);
      lampRef.current.setColorAt(i * 2, LAMP);
      lampRef.current.setColorAt(i * 2 + 1, LAMP);
      writeSeat(i);
    }
    for (const r of [cushionRef, backRef, pillowRef, footRef, baseRef, armRef, woodRef, lampRef]) {
      r.current.instanceMatrix.needsUpdate = true;
      r.current.instanceColor.needsUpdate = true;
      r.current.computeBoundingSphere();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seats]);

  // selection changes: keep a Set for the frame loop and place the gold pins
  useLayoutEffect(() => {
    selectedRef.current = new Set(selectedIds);
    const byId = new Map(seats.map((s) => [s.id, s]));
    const o = new THREE.Object3D();
    let n = 0;
    for (const id of selectedIds) {
      const s = byId.get(id);
      if (!s || hideMarkerId === '*' || id === hideMarkerId) continue;
      o.position.set(s.x, s.y + 1.62, s.z);
      o.rotation.set(Math.PI, 0, 0); // cone points down at the seat
      o.updateMatrix();
      markerRef.current.setMatrixAt(n++, o.matrix);
    }
    markerRef.current.count = n;
    markerRef.current.instanceMatrix.needsUpdate = true;
    markerRef.current.computeBoundingSphere();
  }, [selectedIds, seats, hideMarkerId]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const k = reduced.current ? 1 : 1 - Math.exp(-dt * 12);
    let colorDirty = false;
    for (let i = 0; i < N; i++) {
      targetColor(i, tmp.c);
      const o = i * 3;
      const dr = tmp.c.r - anim.rgb[o];
      const dg = tmp.c.g - anim.rgb[o + 1];
      const db = tmp.c.b - anim.rgb[o + 2];
      if (Math.abs(dr) + Math.abs(dg) + Math.abs(db) > 0.002) {
        anim.rgb[o] += dr * k;
        anim.rgb[o + 1] += dg * k;
        anim.rgb[o + 2] += db * k;
        tmp.c.setRGB(anim.rgb[o], anim.rgb[o + 1], anim.rgb[o + 2]);
        pillowRef.current.setColorAt(i, tmp.c);
        colorDirty = true;
      }
      const s = seats[i];
      const liftGoal =
        hoverRef.current === i && s.status === 'available' ? HOVER_LIFT : selectedRef.current.has(s.id) ? SELECTED_LIFT : 0;
      const dl = liftGoal - anim.lift[i];
      if (Math.abs(dl) > 0.0004) {
        anim.lift[i] += dl * k;
        writeSeat(i);
        matrixDirty.current = true;
      }
    }
    if (colorDirty) {
      pillowRef.current.instanceColor.needsUpdate = true;
    }
    if (matrixDirty.current) {
      for (const r of [cushionRef, backRef, pillowRef, footRef, baseRef, armRef, woodRef, lampRef]) r.current.instanceMatrix.needsUpdate = true;
      matrixDirty.current = false;
    }
  });
  const matrixDirty = useRef(false);

  const setHover = (i) => {
    if (hoverRef.current === i) return;
    hoverRef.current = i;
    // The detail card appears after a short pause, so passing over seats does not flash it.
    clearTimeout(tipTimer.current);
    setHovered(null);
    if (i >= 0) tipTimer.current = setTimeout(() => setHovered(i), 450);
    const s = i < 0 ? null : seats[i];
    gl.domElement.style.cursor = s ? (s.status === 'available' ? 'pointer' : 'not-allowed') : '';
  };

  const handlers = {
    onPointerMove: (e) => {
      e.stopPropagation();
      if (e.instanceId != null) setHover(e.instanceId);
    },
    onPointerOut: () => setHover(-1),
    onClick: (e) => {
      if (e.delta > 5) return; // it was a drag (orbit / look-around), not a tap
      e.stopPropagation();
      if (e.instanceId != null) onToggleSeat(seats[e.instanceId].id);
    },
  };

  useEffect(() => () => { gl.domElement.style.cursor = ''; }, [gl]);

  const hs = hovered != null ? seats[hovered] : null;

  return (
    <group>
      <instancedMesh ref={cushionRef} args={[geo.cushion, null, N]} castShadow receiveShadow {...handlers}>
        <meshStandardMaterial roughness={0.42} metalness={0.1} />
      </instancedMesh>
      <instancedMesh ref={backRef} args={[geo.back, null, N]} castShadow receiveShadow {...handlers}>
        <meshStandardMaterial roughness={0.42} metalness={0.1} />
      </instancedMesh>
      <instancedMesh ref={pillowRef} args={[geo.pillow, null, N]} castShadow {...handlers}>
        <meshStandardMaterial roughness={0.75} metalness={0} />
      </instancedMesh>
      <instancedMesh ref={footRef} args={[geo.foot, null, N]} castShadow {...handlers}>
        <meshStandardMaterial roughness={0.42} metalness={0.1} />
      </instancedMesh>
      <instancedMesh ref={woodRef} args={[geo.wood, null, N * 2]} raycast={() => null}>
        <meshStandardMaterial roughness={0.5} metalness={0.05} />
      </instancedMesh>
      <instancedMesh ref={lampRef} args={[geo.lamp, null, N * 2]} raycast={() => null}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={baseRef} args={[geo.base, null, N]} castShadow>
        <meshStandardMaterial roughness={0.7} metalness={0.3} />
      </instancedMesh>
      <instancedMesh ref={armRef} args={[geo.arm, null, N * 2]} castShadow>
        <meshStandardMaterial roughness={0.42} metalness={0.1} />
      </instancedMesh>
      <instancedMesh ref={markerRef} args={[geo.marker, null, maxSeats]} raycast={() => null}>
        <meshBasicMaterial color={SEAT_COLORS.selected} toneMapped={false} />
      </instancedMesh>
      {hs && (
        <Html position={[hs.x, hs.y + 2.9, hs.z]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className={`seat-tip seat-tip-${hs.status === 'available' ? hs.category : hs.status}`}>
            <div className="seat-tip-title">
              Row {hs.row} · Seat {hs.number}
            </div>
            <div className="seat-tip-line">
              <span className="seat-tip-dot" />
              {hs.status === 'available'
                ? CATEGORY_META[hs.category].label
                : hs.status === 'booked'
                  ? 'Already booked'
                  : 'Not available for this ticket'}
              {hs.status === 'available' && hs.price > 0 && <strong>{formatKWD(hs.price)}</strong>}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}

export const SeatInstances = memo(SeatInstancesImpl);
