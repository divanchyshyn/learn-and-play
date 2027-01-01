import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Camera, WebGLRenderer } from 'three';
import { useWords } from '../language/useLanguage';
import { Button } from '../ui/Button';
import { FrameMeter, Pace, pixelRatio, SHARPNESS } from './frameRate';
import { DETAIL, UNMIRRORED } from './layers';
import { Falling } from './Falling';
import { AIRS, look } from './look';
import type { Weather } from './look';
import { Quality } from './quality';
import { Sky, Sun } from './Sky';
import type { Point } from './shapes';
import { hasWebGL } from './support';
import styles from './Stage.module.css';
import { WORDS } from './words';

interface Props {
  /** What the picture shows, in the player's language, for those who cannot see it. */
  label: string;
  children: ReactNode;
  /** Shown instead when the device cannot draw 3D. The game should still be playable with it. */
  fallback?: ReactNode;
  /** Draws only when something changes. For scenes where nothing moves by itself. */
  still?: boolean;
  /** Metres around the middle that have shadows. */
  shadowReach?: number;
  /** What the shadows stay around, when it moves away from the middle. */
  shadowsFollow?: () => Point;
  /** Told true when the whole scene is in the picture, and false when it is loading again. */
  onReady?: (ready: boolean) => void;
  /** When it changes, the light goes there in two or three seconds. */
  weather?: Weather;
  /** The weather to begin with, until the scene is in the picture. */
  from?: Weather;
}

/** A lost picture often comes back by itself. */
const PATIENCE_MS = 3000;

/** For a scene that moves: draws it all the time, but not more often than anyone needs, and tells when that is too much for the device. */
function Moving({ onSlow }: { onSlow: () => void }) {
  const [meter] = useState(() => new FrameMeter());
  const advance = useThree((state) => state.advance);
  useEffect(() => {
    const pace = new Pace();
    let start: number | null = null;
    let next = 0;
    const draw = (now: number) => {
      next = requestAnimationFrame(draw);
      start ??= now;
      if (pace.due(now)) advance((now - start) / 1000);
    };
    next = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(next);
  }, [advance]);
  useFrame(() => {
    if (meter.push(performance.now())) onSlow();
  });
  return null;
}

/** Pictures that are drawn before the scene is shown: the first is slow, and the camera and the shadows need one each. */
const FIRST = 3;

/** Beside the scene inside `Suspense`, so it is there only while the scene is. */
function Shown({ onChange }: { onChange: (shown: boolean) => void }) {
  const drawn = useRef(0);
  const invalidate = useThree((state) => state.invalidate);
  const change = useEffectEvent(onChange);
  useLayoutEffect(() => {
    drawn.current = 0;
    invalidate();
    return () => change(false);
  }, [invalidate]);
  useFrame(() => {
    if (drawn.current > FIRST) return;
    drawn.current += 1;
    if (drawn.current > FIRST) onChange(true);
    invalidate();
  });
  return null;
}

/**
 * The one canvas for all 3D: sky, sun, shadows, tone mapping, and a sharpness
 * that follows the frame rate. It fills its parent, which needs a size and
 * `position: relative` (`PlayArea` gives both). Leaving the page frees it.
 */
export function Stage({ label, children, fallback, still = false, shadowReach, shadowsFollow, onReady, weather = 'clear', from = weather }: Props) {
  const t = useWords(WORDS);
  const [step, setStep] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [lost, setLost] = useState(false);
  const [shown, setShown] = useState(false);
  /** Something falls, or has fallen: it is still seen while the weather clears. */
  const [wet, setWet] = useState(false);
  if (!wet && [weather, from].some((one) => AIRS[one].rain + AIRS[one].snow > 0)) setWet(true);

  if (!hasWebGL() || lost) {
    return (
      <div className={styles.fallback} role="group" aria-label={label}>
        {fallback ?? <p>{t.cannotShow}</p>}
        {lost && (
          <Button
            onClick={() => {
              setAttempt(attempt + 1);
              setLost(false);
            }}
          >
            {t.tryAgain}
          </Button>
        )}
      </div>
    );
  }

  const watch = ({ gl, camera }: { gl: WebGLRenderer; camera: Camera }) => {
    camera.layers.enable(UNMIRRORED);
    camera.layers.enable(DETAIL);
    const canvas = gl.domElement;
    canvas.addEventListener('webglcontextlost', () => {
      const giveUp = setTimeout(() => {
        // Leaving the page also loses the picture, on purpose.
        if (canvas.isConnected) setLost(true);
      }, PATIENCE_MS);
      canvas.addEventListener('webglcontextrestored', () => {
        clearTimeout(giveUp);
        // The light from the sky and the shadows are drawn only once, and are gone. A new canvas makes everything again.
        if (canvas.isConnected) setAttempt((now) => now + 1);
      }, { once: true });
    });
  };

  return (
    <div className={styles.stage} data-shown={shown} role="img" aria-label={label}>
      <Canvas
        key={attempt}
        shadows="percentage"
        dpr={pixelRatio(window.devicePixelRatio, SHARPNESS[step]!, window.innerWidth * window.innerHeight)}
        // `Moving` draws the others.
        frameloop={still ? 'demand' : 'never'}
        camera={{ fov: 35, near: 0.1, far: 1500 }}
        gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: look.toneMapping, toneMappingExposure: look.exposure }}
        onCreated={watch}
        // Before the first picture nothing has its place yet, so a press would land on the wrong thing.
        style={{ pointerEvents: shown ? 'auto' : 'none' }}
      >
        <Quality value={step}>
          <Sky weather={weather} from={from} ready={shown} />
          <Sun reach={shadowReach} follow={shadowsFollow} />
          {!still && <Moving onSlow={() => setStep((now) => Math.min(now + 1, SHARPNESS.length - 1))} />}
          <Suspense>
            {children}
            {wet && <Falling />}
            <Shown
              onChange={(now) => {
                setShown(now);
                onReady?.(now);
              }}
            />
          </Suspense>
        </Quality>
      </Canvas>
    </div>
  );
}
