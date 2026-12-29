import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { CanvasTexture, Color, SRGBColorSpace } from 'three';
import type { ThreeElements } from '@react-three/fiber';

interface Props extends Omit<ThreeElements['mesh'], 'args' | 'children'> {
  text: string;
  /** Height of the sign in metres. The width follows the text. */
  height?: number;
  colour?: string;
  /** The plate. Null paints the text straight on what is behind it. */
  background?: string | null;
  /** How much of its light is its own, from 0 for paint to 1 for a lit display. */
  glow?: number;
}

const PIXELS = 128;
const FONT = `600 ${PIXELS * 0.68}px 'Lexend Variable', sans-serif`;

/** A painted sign with a thin frame, such as "28 m". It uses the font of the site, so nothing is downloaded. */
export function Sign({ text, height = 0.5, colour = '#14242c', background = '#e9ecea', glow = 0, ...mesh }: Props) {
  const invalidate = useThree((state) => state.invalidate);
  const { texture, width, draw } = useMemo(() => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d')!;
    context.font = FONT;
    canvas.width = Math.ceil(context.measureText(text).width + PIXELS * 0.6);
    canvas.height = PIXELS;
    const made = new CanvasTexture(canvas);
    made.colorSpace = SRGBColorSpace;
    made.anisotropy = 8;
    const paintIt = () => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      if (background) {
        const plate = (inset: number, corner: number) => {
          context.beginPath();
          context.roundRect(inset, inset, canvas.width - inset * 2, canvas.height - inset * 2, corner);
        };
        plate(1, 16);
        context.fillStyle = background;
        context.fill();
        plate(9, 9);
        context.globalAlpha = 0.55;
        context.strokeStyle = colour;
        context.lineWidth = 3;
        context.stroke();
        context.globalAlpha = 1;
      }
      context.fillStyle = colour;
      context.font = FONT;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(text, canvas.width / 2, PIXELS * 0.53, canvas.width - PIXELS * 0.2);
      made.needsUpdate = true;
    };
    paintIt();
    return { texture: made, width: canvas.width / PIXELS, draw: paintIt };
  }, [text, colour, background]);

  useEffect(() => {
    let shown = true;
    // Drawn once more when the font has arrived.
    void document.fonts?.load(FONT, text).then(() => {
      if (!shown) return;
      draw();
      invalidate();
    });
    return () => {
      shown = false;
      texture.dispose();
    };
  }, [draw, texture, text, invalidate]);

  return (
    <mesh {...mesh}>
      <planeGeometry args={[width * height, height]} />
      <meshStandardMaterial
        map={texture}
        roughness={glow > 0 ? 1 : 0.6}
        color={new Color().setScalar(1 - Math.min(1, glow))}
        transparent
        depthWrite={background !== null}
        alphaTest={0.02}
        envMapIntensity={1 - Math.min(1, glow)}
        emissive="#ffffff"
        emissiveMap={texture}
        emissiveIntensity={glow}
      />
    </mesh>
  );
}
