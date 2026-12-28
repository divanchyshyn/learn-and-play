import type { ButtonHTMLAttributes } from 'react';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import styles from './Button.module.css';

type Look = 'plain' | 'primary' | 'quiet';

export function buttonClass(look: Look = 'plain', iconOnly = false): string {
  return [styles.button, look !== 'plain' && styles[look], iconOnly && styles.icon].filter(Boolean).join(' ');
}

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> & { look?: Look };

/** `primary` is the one next step on a screen. */
export function Button({ look, type = 'button', ...rest }: Props) {
  return <button type={type} className={buttonClass(look)} {...rest} />;
}

/** A button that shows only a picture. `label` says what it does. */
export function IconButton({ icon, label, look = 'quiet', type = 'button', ...rest }: Omit<Props, 'children'> & { icon: IconName; label: string }) {
  return (
    <button type={type} className={buttonClass(look, true)} aria-label={label} title={label} {...rest}>
      <Icon name={icon} />
    </button>
  );
}
