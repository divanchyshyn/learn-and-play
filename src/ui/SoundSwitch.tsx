import { useWords } from '../language/useLanguage';
import { progress, useProgress } from '../progress';
import { IconButton } from './Button';
import { play } from './sound';
import { WORDS } from './words';

/** Turns the sound of the whole site on and off. */
export function SoundSwitch() {
  const t = useWords(WORDS);
  const on = useProgress((p) => p.sound);
  return (
    <IconButton
      icon={on ? 'speaker' : 'silent'}
      label={on ? t.soundOff : t.soundOn}
      onClick={() => {
        progress.setSound(!on);
        play('click');
      }}
    />
  );
}
