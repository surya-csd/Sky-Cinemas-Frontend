// @ts-nocheck -- ported from the supplied sky-cinemas-3d-seats module
import { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Room } from './Room';
import { SeatInstances } from './SeatInstances';
import { CameraRig, OVERVIEW_FOV, OVERVIEW_POS } from './CameraRig';
import { AUDITORIUM } from './layout';

class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    this.props.onError?.(error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * The trailer plays on the screen itself, with sound (the click on the play button allows it).
 * A black panel covers the whole 2.39:1 screen and the 16:9 picture sits centred in it, like a
 * real projection. The panel is warped every frame onto the four projected corners of the screen,
 * so it keeps its perspective from any seat and any camera angle.
 */
const PANEL_W = 1195;
const PANEL_H = 500;
// The picture is scaled to cover the whole screen (like object-fit: cover), so no black bars are left around it.
const VIDEO_H = Math.round((PANEL_W * 9) / 16);

function TrailerOnScreen({ trailerId, playing, onPlay }) {
  // The overlay mounts a moment after the scene, once the canvas has settled.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 400);
    return () => clearTimeout(timer);
  }, []);
  const { screen } = AUDITORIUM;
  const panel = useRef();
  const corners = useMemo(() => {
    const hw = screen.width / 2;
    const z = screen.z + 0.1;
    return [
      new THREE.Vector3(-hw, screen.bottom + screen.height, z),
      new THREE.Vector3(hw, screen.bottom + screen.height, z),
      new THREE.Vector3(hw, screen.bottom, z),
      new THREE.Vector3(-hw, screen.bottom, z),
    ];
  }, [screen]);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const cover = useRef();
  const frame = useRef();
  // While the trailer plays, the same gold button pauses and resumes it (YouTube's own controls are off).
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;
  useEffect(() => {
    if (!playing) setPaused(false);
  }, [playing]);
  const toggle = () => {
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: paused ? 'playVideo' : 'pauseVideo', args: '' }), 'https://www.youtube-nocookie.com');
    setPaused(!paused);
  };
  const pointer = useRef(null);
  const { gl } = useThree();
  useEffect(() => {
    const move = (e) => {
      const r = gl.domElement.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      pointer.current = inside ? [e.clientX - r.left, e.clientY - r.top] : null;
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [gl]);

  useFrame(({ camera, size }) => {
    const el = panel.current;
    if (!el) return;
    const pts = [];
    for (const corner of corners) {
      tmp.copy(corner).project(camera);
      if (tmp.z > 1) {
        el.style.display = 'none';
        return;
      }
      pts.push([((tmp.x + 1) / 2) * size.width, ((1 - tmp.y) / 2) * size.height]);
    }
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = pts;
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
    const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    const det = dx1 * dy2 - dy1 * dx2;
    const g = det ? (dx3 * dy2 - dy3 * dx2) / det : 0;
    const h = det ? (dx1 * dy3 - dy1 * dx3) / det : 0;
    const A = x1 - x0 + g * x1, B = x3 - x0 + h * x3, D = y1 - y0 + g * y1, E = y3 - y0 + h * y3;
    el.style.display = 'block';
    // Reveal the play button only while the pointer is over the screen (always on touch screens).
    const p = pointer.current;
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    const over = !!p && p[0] >= Math.min(...xs) && p[0] <= Math.max(...xs) && p[1] >= Math.min(...ys) && p[1] <= Math.max(...ys);
    const touch = typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;
    const c = cover.current;
    if (c) {
      const show = over || touch || pausedRef.current;
      c.style.opacity = show ? '1' : '0';
      c.style.pointerEvents = show ? 'auto' : 'none';
    }
    el.style.transform = `matrix3d(${A / PANEL_W},${D / PANEL_W},0,${g / PANEL_W},${B / PANEL_H},${E / PANEL_H},0,${h / PANEL_H},0,0,1,0,${x0},${y0},0,1)`;
  });

  if (!ready) return null;
  return (
    <Html calculatePosition={() => [0, 0]} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <div
        ref={panel}
        style={{ position: 'absolute', left: 0, top: 0, width: PANEL_W, height: PANEL_H, transformOrigin: '0 0', background: playing ? '#000' : 'transparent', display: 'none', overflow: 'hidden', pointerEvents: playing ? 'auto' : 'none' }}
      >
        {playing && (
        <iframe
          ref={frame}
          width={PANEL_W}
          height={VIDEO_H}
          src={`https://www.youtube-nocookie.com/embed/${trailerId}?autoplay=1&controls=0&rel=0&playsinline=1&modestbranding=1&iv_load_policy=3&fs=0&disablekb=1&enablejsapi=1`}
          title="Trailer on the cinema screen"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          style={{ position: 'absolute', left: 0, top: (PANEL_H - VIDEO_H) / 2, border: 0, display: 'block', pointerEvents: 'none' }}
        />
        )}
        <div ref={cover} className="screen-cover" style={playing ? { background: 'transparent' } : undefined}>
          <button
            type="button"
            className="screen-play"
            aria-label={!playing ? 'Play the trailer on the screen' : paused ? 'Resume the trailer' : 'Pause the trailer'}
            onClick={playing ? toggle : onPlay}
          >
            {playing && !paused ? (
              <svg viewBox="0 0 24 24" width="44" height="44" aria-hidden="true">
                <path d="M8 6v12M16 6v12" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="44" height="44" aria-hidden="true">
                <path d="M9 6.5v11l9-5.5z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </Html>
  );
}

function Lights() {
  const { screen } = AUDITORIUM;
  return (
    <>
      <ambientLight intensity={0.55} color="#7f9fcf" />
      <hemisphereLight args={['#6f9ad6', '#0a1730', 0.65]} />
      {/* spill from the screen onto the audience */}
      <pointLight position={[0, screen.bottom + screen.height / 2, 3.5]} intensity={90} distance={40} decay={1.6} color="#8fbaf5" />
      {/* soft key from above, the only shadow caster */}
      <directionalLight
        position={[3, 14, 12]}
        intensity={1.1}
        color="#cfe0ff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-near={1}
        shadow-camera-far={40}
        shadow-bias={-0.0004}
      />
    </>
  );
}

export default function Auditorium3D({
  seats,
  rowsMeta,
  selectedIds,
  onToggleSeat,
  cameraMode,
  viewSeat,
  resetNonce,
  zoomCmd,
  active,
  reducedMotion,
  maxSeats,
  trailerId,
  trailerPlaying,
  onPlayTrailer,
  onError,
}) {
  // Closing the canvas makes three.js release its WebGL context on purpose, which also fires "webglcontextlost". That is not a failure:
  // only a loss while this view is on screen is reported, otherwise leaving 3D would switch it off for good.
  const alive = useRef(true);
  const report = useRef(onError);
  report.current = onError;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const hideMarkerId = cameraMode === 'seat' ? '*' : null; // no markers while looking from a seat
  const glProps = useMemo(() => ({ antialias: true, powerPreference: 'high-performance' }), []);

  return (
    <SceneBoundary onError={onError}>
      <Canvas
        aria-label="Interactive 3D cinema auditorium. A 2D seat map is also available."
        role="img"
        shadows
        dpr={[1, 1.75]}
        frameloop={active ? 'always' : 'never'}
        gl={glProps}
        camera={{ fov: OVERVIEW_FOV, near: 0.1, far: 120, position: OVERVIEW_POS.toArray() }}
        onCreated={({ gl, scene }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.15;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
          scene.background = new THREE.Color('#081426');
          const lost = (e) => {
            e.preventDefault();
            if (alive.current) report.current?.(new Error('WebGL context lost'));
          };
          gl.domElement.addEventListener('webglcontextlost', lost);
        }}
        style={{ position: 'absolute', inset: 0 }}
      >
        <Lights />
        <Room rowsMeta={rowsMeta} seats={seats} />
        {trailerId && <TrailerOnScreen trailerId={trailerId} playing={trailerPlaying} onPlay={onPlayTrailer} />}
        <SeatInstances
          seats={seats}
          selectedIds={selectedIds}
          onToggleSeat={onToggleSeat}
          hideMarkerId={hideMarkerId}
          reducedMotion={reducedMotion}
          maxSeats={maxSeats}
        />
        <CameraRig mode={cameraMode} viewSeat={viewSeat} resetNonce={resetNonce} zoomCmd={zoomCmd} reducedMotion={reducedMotion} />
      </Canvas>
    </SceneBoundary>
  );
}
