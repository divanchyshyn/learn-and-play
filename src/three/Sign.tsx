import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import type { ThreeElements } from '@react-three/fiber';

interface Props extends Omit<ThreeElements['mesh'], 'args' | 'children'> {
  text: string;
  /** Height of the sign in metres. The width follows the text. */
  height?: number;
  colour?: string;
  background?: string;
}

const PIXELS = 128;
const FONT = `600 ${PIXELS * 0.68}px 'Lexend Variable', sans-serif`;

/** A flat painted sign, such as "28 m". It uses the font of the site, so nothing is downloaded. */
export function Sign({ text, height = 0.5, colour = '#14242c', background = '#e9ecea', ...mesh }: Props) {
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
      context.fillStyle = background;
      context.fillRect(0, 0, canvas.width, canvas.height);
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
      <meshStandardMaterial map={texture} roughness={0.6} />
    </mesh>
  );
}
