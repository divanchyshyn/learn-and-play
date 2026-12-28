import { progress, useProgress } from '../progress';
import { IconButton } from './Button';
import { play } from './sound';

/** Turns the sound of the whole site on and off. */
export function SoundSwitch() {
  const on = useProgress((p) => p.sound);
  return (
    <IconButton
      icon={on ? 'speaker' : 'silent'}
      label={on ? 'Slå av lyd' : 'Slå på lyd'}
      onClick={() => {
        progress.setSound(!on);
        play('click');
      }}
    />
  );
}
