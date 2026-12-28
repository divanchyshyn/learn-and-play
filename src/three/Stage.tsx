import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useState } from 'react';
import type { ReactNode } from 'react';
import type { WebGLRenderer } from 'three';
import { Button } from '../ui/Button';
import { FrameMeter, pixelRatio, SHARPNESS } from './frameRate';
import { morning, toneMapping } from './look';
import type { Look } from './look';
import { LookContext } from './LookContext';
import { GrainProvider } from './materials';
import { Sky, Sun } from './Sky';
import { hasWebGL } from './support';
import styles from './Stage.module.css';

interface Props {
  /** What the picture shows, in Norwegian, for those who cannot see it. */
  label: string;
  children: ReactNode;
  /** Shown instead when the device cannot draw 3D. The game should still be playable with it. */
  fallback?: ReactNode;
  /** Draws only when something changes. For scenes where nothing moves by itself. */
  still?: boolean;
  /** Metres around the middle that have shadows. */
  shadowReach?: number;
  look?: Look;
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

/**
 * The one canvas for all 3D: sky, sun, shadows, tone mapping, and a sharpness
 * that follows the frame rate. It fills its parent, which needs a size and
 * `position: relative` (`PlayArea` gives both). Leaving the page frees it.
 */
export function Stage({ label, children, fallback, still = false, shadowReach, look = morning }: Props) {
  const [step, setStep] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [lost, setLost] = useState(false);

  if (!hasWebGL() || lost) {
    return (
      <div className={styles.fallback} role="group" aria-label={label}>
        {fallback ?? <p>3D-bildet kan ikke vises her.</p>}
        {lost && (
          <Button
            onClick={() => {
              setAttempt(attempt + 1);
              setLost(false);
            }}
          >
            Prøv igjen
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
    <div className={styles.stage} role="img" aria-label={label}>
      <Canvas
        key={attempt}
        shadows="percentage"
        dpr={pixelRatio(window.devicePixelRatio, SHARPNESS[step]!)}
        frameloop={still ? 'demand' : 'always'}
        camera={{ fov: 35, near: 0.1, far: 1500 }}
        gl={{ antialias: true, powerPreference: 'high-performance', toneMapping }}
        onCreated={watch}
      >
        <LookContext value={look}>
        <GrainProvider>
          <Sky />
          <Sun reach={shadowReach} />
          <AdaptiveSharpness onSlow={() => setStep((now) => Math.min(now + 1, SHARPNESS.length - 1))} />
          <Suspense>{children}</Suspense>
        </GrainProvider>
        </LookContext>
      </Canvas>
    </div>
  );
}
