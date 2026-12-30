// @ts-nocheck -- ported from the supplied sky-cinemas-3d-seats module
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { AUDITORIUM, getEyePosition, screenCentreY } from './layout';

export const OVERVIEW_POS = new THREE.Vector3(0, 10.8, 29);
export const OVERVIEW_TARGET = new THREE.Vector3(0, 2.6, 10.5);
export const OVERVIEW_FOV = 40;
let SEAT_FOV = 62;
const SEAT_FOV_RANGE = [34, 92];
/** Vertical field of view that keeps the whole screen in frame: wider on portrait screens. */
const seatFovFor = (aspect) =>
  THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(76) / 2) / Math.max(aspect, 0.3))), 52, 90);
const TARGET_MIN = new THREE.Vector3(-6, 0.5, 3);
const TARGET_MAX = new THREE.Vector3(6, 6, 16);
const DIST_RANGE = [9, 64];
const PITCH_LIMIT = [-0.7, 0.8]; // yaw is free: a full 360 degrees while seated
const UP = new THREE.Vector3(0, 1, 0);

/** Camera pose for someone seated in `seat`, looking at the middle of the screen. */
export function getSeatCameraPose(seat) {
  const eye = getEyePosition(seat);
  return {
    position: new THREE.Vector3(eye.x, eye.y, eye.z),
    lookAt: new THREE.Vector3(0, screenCentreY(), AUDITORIUM.screen.z),
  };
}

/** Overview pose; narrow (portrait) viewports pull back so the full seat block stays in frame. */
export function getOverviewPose(aspect) {
  const f = THREE.MathUtils.clamp(Math.pow(1.6 / Math.max(aspect, 0.3), 0.75), 1, 2);
  const pos = OVERVIEW_TARGET.clone().add(OVERVIEW_POS.clone().sub(OVERVIEW_TARGET).multiplyScalar(f));
  return { pos, target: OVERVIEW_TARGET.clone() };
}

const damp3 = (v, g, lambda, dt) => {
  v.x = THREE.MathUtils.damp(v.x, g.x, lambda, dt);
  v.y = THREE.MathUtils.damp(v.y, g.y, lambda, dt);
  v.z = THREE.MathUtils.damp(v.z, g.z, lambda, dt);
};

/**
 * Two camera modes:
 *  - overview: OrbitControls (rotate / zoom / limited pan, clamped target)
 *  - seat:     animated move to the seat's eye position, looking at the screen,
 *              with limited drag look-around
 * Transitions use frame-rate independent damping (instant under reduced motion).
 */
export function CameraRig({ mode, viewSeat, resetNonce, zoomCmd, reducedMotion }) {
  const startedSeated = useRef(mode === 'seat' && Boolean(viewSeat));
  const { camera, gl } = useThree();
  const size = useThree((st) => st.size);
  SEAT_FOV = seatFovFor(size.width / size.height);
  const overview = useRef(getOverviewPose(size.width / size.height));
  overview.current = getOverviewPose(size.width / size.height);
  const controls = useRef();
  const [controlsOn, setControlsOn] = useState(true);

  const phase = useRef('overview'); // overview | toSeat | seat | toOverview
  const goalPos = useRef(OVERVIEW_POS.clone());
  const goalLook = useRef(OVERVIEW_TARGET.clone());
  const goalFov = useRef(OVERVIEW_FOV);
  const fovGoalSeat = useRef(SEAT_FOV);
  const look = useRef(OVERVIEW_TARGET.clone());
  const baseLook = useRef(new THREE.Vector3());
  const lookOffset = useRef({ yaw: 0, pitch: 0 });
  const zoomGoal = useRef(null);
  const tmp = useRef({ dir: new THREE.Vector3(), right: new THREE.Vector3(), off: new THREE.Vector3(), aim: new THREE.Vector3() });
  const reduced = useRef(reducedMotion);
  reduced.current = reducedMotion;

  useLayoutEffect(() => {
    if (startedSeated.current) {
      // Open already seated, facing the screen, so the first thing anyone sees is the picture.
      const pose = getSeatCameraPose(viewSeat);
      camera.position.copy(pose.position);
      baseLook.current.copy(pose.lookAt);
      look.current.copy(pose.lookAt);
      goalPos.current.copy(pose.position);
      goalLook.current.copy(pose.lookAt);
      camera.fov = SEAT_FOV;
      fovGoalSeat.current = SEAT_FOV;
      phase.current = 'seat';
      camera.updateProjectionMatrix();
      camera.lookAt(pose.lookAt);
      return;
    }
    camera.position.copy(overview.current.pos);
    camera.fov = OVERVIEW_FOV;
    camera.updateProjectionMatrix();
    camera.lookAt(OVERVIEW_TARGET);
  }, [camera]);

  // Wheel only zooms the 3D view with Ctrl/⌘ (or trackpad pinch). A plain wheel falls
  // through, so the page keeps scrolling normally over the canvas.
  useEffect(() => {
    const el = gl.domElement;
    const wrapper = el.parentElement;
    const onWheelCapture = (e) => {
      if (controls.current) controls.current.enableZoom = e.ctrlKey || e.metaKey;
    };
    wrapper.addEventListener('wheel', onWheelCapture, { capture: true, passive: true });
    return () => wrapper.removeEventListener('wheel', onWheelCapture, { capture: true });
  }, [gl]);

  // Vertical swipes scroll the page on touch devices; horizontal drags still rotate.
  useEffect(() => {
    const el = gl.domElement;
    const apply = () => { el.style.touchAction = 'pan-y'; };
    apply();
    const id = requestAnimationFrame(apply);
    return () => cancelAnimationFrame(id);
  }, [gl, controlsOn]);

  // Mode changes
  useEffect(() => {
    const c = controls.current;
    if (mode === 'seat' && viewSeat) {
      const pose = getSeatCameraPose(viewSeat);
      goalPos.current.copy(pose.position);
      baseLook.current.copy(pose.lookAt);
      goalLook.current.copy(pose.lookAt);
      goalFov.current = SEAT_FOV;
      fovGoalSeat.current = SEAT_FOV;
      lookOffset.current = { yaw: 0, pitch: 0 };
      if (phase.current === 'overview' || phase.current === 'toOverview') {
        look.current.copy(c ? c.target : OVERVIEW_TARGET);
      }
      phase.current = 'toSeat';
      setControlsOn(false);
    } else if (phase.current !== 'overview') {
      goalPos.current.copy(overview.current.pos);
      goalLook.current.copy(overview.current.target);
      goalFov.current = OVERVIEW_FOV;
      phase.current = 'toOverview';
      setControlsOn(false);
    }
  }, [mode, viewSeat]);

  // Reset camera
  useEffect(() => {
    if (!resetNonce) return;
    if (mode === 'seat') {
      lookOffset.current = { yaw: 0, pitch: 0 };
      fovGoalSeat.current = SEAT_FOV;
      return;
    }
    look.current.copy(controls.current ? controls.current.target : OVERVIEW_TARGET);
    goalPos.current.copy(overview.current.pos);
    goalLook.current.copy(overview.current.target);
    goalFov.current = OVERVIEW_FOV;
    zoomGoal.current = null;
    phase.current = 'toOverview';
    setControlsOn(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetNonce]);

  // Zoom buttons
  useEffect(() => {
    if (!zoomCmd) return;
    const factor = zoomCmd.dir > 0 ? 0.78 : 1.28;
    if (phase.current === 'seat' || phase.current === 'toSeat') {
      fovGoalSeat.current = THREE.MathUtils.clamp(fovGoalSeat.current * factor, ...SEAT_FOV_RANGE);
    } else if (controls.current) {
      const dist = camera.position.distanceTo(controls.current.target);
      zoomGoal.current = THREE.MathUtils.clamp((zoomGoal.current ?? dist) * factor, ...DIST_RANGE);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomCmd?.id]);

  // Drag to look around while seated
  useEffect(() => {
    if (mode !== 'seat') return undefined;
    const el = gl.domElement;
    let last = null;
    const down = (e) => { last = { x: e.clientX, y: e.clientY }; };
    const move = (e) => {
      if (!last || phase.current !== 'seat') return;
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      last = { x: e.clientX, y: e.clientY };
      const o = lookOffset.current;
      o.yaw += dx * 0.0035;
      o.pitch = THREE.MathUtils.clamp(o.pitch + dy * 0.0035, PITCH_LIMIT[0], PITCH_LIMIT[1]);
    };
    const up = () => { last = null; };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [mode, gl]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const lambda = reduced.current ? 200 : 3.4;
    const p = phase.current;
    const t = tmp.current;

    if (p === 'toSeat' || p === 'toOverview') {
      damp3(camera.position, goalPos.current, lambda, dt);
      damp3(look.current, goalLook.current, lambda, dt);
      camera.fov = THREE.MathUtils.damp(camera.fov, goalFov.current, lambda, dt);
      camera.updateProjectionMatrix();
      camera.lookAt(look.current);
      const arrived =
        camera.position.distanceTo(goalPos.current) < 0.04 &&
        look.current.distanceTo(goalLook.current) < 0.04 &&
        Math.abs(camera.fov - goalFov.current) < 0.15;
      if (arrived) {
        camera.position.copy(goalPos.current);
        look.current.copy(goalLook.current);
        camera.fov = goalFov.current;
        camera.updateProjectionMatrix();
        if (p === 'toSeat') {
          phase.current = 'seat';
        } else {
          const c = controls.current;
          if (c) {
            c.target.copy(OVERVIEW_TARGET);
            camera.lookAt(OVERVIEW_TARGET);
          }
          phase.current = 'overview';
          setControlsOn(true);
        }
      }
    } else if (p === 'seat') {
      const o = lookOffset.current;
      t.dir.copy(baseLook.current).sub(camera.position).normalize();
      t.dir.applyAxisAngle(UP, o.yaw);
      t.right.crossVectors(t.dir, UP).normalize();
      t.dir.applyAxisAngle(t.right, o.pitch);
      t.aim.copy(camera.position).addScaledVector(t.dir, 10);
      damp3(look.current, t.aim, reduced.current ? 200 : 9, dt);
      camera.lookAt(look.current);
      const f = THREE.MathUtils.damp(camera.fov, fovGoalSeat.current, reduced.current ? 200 : 8, dt);
      if (Math.abs(f - camera.fov) > 0.001) {
        camera.fov = f;
        camera.updateProjectionMatrix();
      }
    } else {
      const c = controls.current;
      if (c) {
        c.target.clamp(TARGET_MIN, TARGET_MAX);
        if (zoomGoal.current != null) {
          t.off.copy(camera.position).sub(c.target);
          const cur = t.off.length();
          const next = THREE.MathUtils.damp(cur, zoomGoal.current, reduced.current ? 200 : 8, dt);
          t.off.setLength(next);
          camera.position.copy(c.target).add(t.off);
          if (Math.abs(next - zoomGoal.current) < 0.02) zoomGoal.current = null;
        }
      }
    }
  });

  return (
    <OrbitControls
      ref={controls}
      enabled={controlsOn}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.55}
      panSpeed={0.6}
      enablePan
      screenSpacePanning={false}
      minDistance={DIST_RANGE[0]}
      maxDistance={DIST_RANGE[1]}
      minPolarAngle={0.25}
      maxPolarAngle={1.42}
      minAzimuthAngle={-1.25}
      maxAzimuthAngle={1.25}
      target={OVERVIEW_TARGET.toArray()}
      touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
      mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }}
    />
  );
}
