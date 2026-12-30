import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { WebGLRenderer } from 'three';
import { useWords } from '../language/useLanguage';
import { Button } from '../ui/Button';
import { FrameMeter, pixelRatio, SHARPNESS } from './frameRate';
import { look } from './look';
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
}

/** A lost picture often comes back by itself. */
const PATIENCE_MS = 3000;

function AdaptiveSharpness({ onSlow }: { onSlow: () => void }) {
  const [meter] = useState(() => new FrameMeter());
  // A scene that draws only now and then says nothing about speed.
  const always = useThree((state) => state.frameloop === 'always');
  useFrame(() => {
    if (always && meter.push(performance.now())) onSlow();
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
export function Stage({ label, children, fallback, still = false, shadowReach, shadowsFollow, onReady }: Props) {
  const t = useWords(WORDS);
  const [step, setStep] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [lost, setLost] = useState(false);
  const [shown, setShown] = useState(false);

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

  const watch = ({ gl }: { gl: WebGLRenderer }) => {
    const canvas = gl.domElement;
    canvas.addEventListener('webglcontextlost', () => {
      const giveUp = setTimeout(() => {
        // Leaving the page also loses the picture, on purpose.
        if (canvas.isConnected) setLost(true);
      }, PATIENCE_MS);
      canvas.addEventListener('webglcontextrestored', () => clearTimeout(giveUp), { once: true });
    });
  };

  return (
    <div className={styles.stage} data-shown={shown} role="img" aria-label={label}>
      <Canvas
        key={attempt}
        shadows="percentage"
        dpr={pixelRatio(window.devicePixelRatio, SHARPNESS[step]!)}
        frameloop={still ? 'demand' : 'always'}
        camera={{ fov: 35, near: 0.1, far: 1500 }}
        gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: look.toneMapping, toneMappingExposure: look.exposure }}
        onCreated={watch}
        // Before the first picture nothing has its place yet, so a press would land on the wrong thing.
        style={{ pointerEvents: shown ? 'auto' : 'none' }}
      >
        <Quality value={step}>
          <Sky />
          <Sun reach={shadowReach} follow={shadowsFollow} />
          <AdaptiveSharpness onSlow={() => setStep((now) => Math.min(now + 1, SHARPNESS.length - 1))} />
          <Suspense>
            {children}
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
