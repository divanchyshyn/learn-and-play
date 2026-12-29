import { useEffect, useEffectEvent, useRef } from 'react';
import type { PointerEvent } from 'react';
import { useWords } from '../language/useLanguage';
import { buttonClass } from './Button';
import { Icon } from './Icon';
import { WORDS } from './words';
import styles from './Keypad.module.css';

interface Props {
  /** The number typed so far, or null when nothing is typed. */
  value: number | null;
  onChange: (value: number | null) => void;
  /** Pressed the check button or Enter. Only called with a number. */
  onSubmit: (value: number) => void;
  maxDigits?: number;
  unit?: string;
  /** Leave out the number at the top when the game shows it itself. */
  showValue?: boolean;
  disabled?: boolean;
  submitLabel?: string;
}

/** Pressing a key must not move the focus to it, or Enter would press that key again. */
const keepFocus = (event: PointerEvent) => event.preventDefault();

/**
 * Number keys on the screen, in two low rows so that the picture gets the room, which also listen to a physical keyboard. There is
 * no text field, so a phone never opens its own keyboard. Show one at a time.
 */
export function Keypad({ value, onChange, onSubmit, maxDigits = 4, unit, showValue = true, disabled = false, submitLabel }: Props) {
  const t = useWords(WORDS);
  const root = useRef<HTMLDivElement>(null);

  const type = (digit: number) => {
    const next = (value ?? 0) * 10 + digit;
    if (!disabled && next < 10 ** maxDigits) onChange(next);
  };
  const erase = () => {
    if (!disabled && value !== null) onChange(value < 10 ? null : Math.floor(value / 10));
  };
  const submit = () => {
    if (!disabled && value !== null) onSubmit(value);
  };

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    const target = event.target instanceof Element ? event.target : document.body;
    if (target.closest('input, textarea, select, [contenteditable]')) return;
    const dialog = document.querySelector('dialog[open]');
    if (dialog && !dialog.contains(root.current)) return;

    if (/^\d$/.test(event.key)) type(Number(event.key));
    else if (event.key === 'Backspace') erase();
    // Enter on a button presses that button.
    else if (event.key === 'Enter' && !event.repeat && !target.closest('button, a')) submit();
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);

  const key = (digit: number) => (
    <button key={digit} type="button" className={buttonClass()} disabled={disabled} onPointerDown={keepFocus} onClick={() => type(digit)}>
      {digit}
    </button>
  );

  return (
    <div ref={root} className={`${styles.keypad} ${showValue ? '' : styles.bare}`} role="group" aria-label={t.keypad}>
      {showValue && (
        <output className={styles.value} aria-label={t.answer}>
          {value ?? '\u00a0'}
          {unit && <span className={styles.unit}>{unit}</span>}
        </output>
      )}
      <button type="button" className={buttonClass()} aria-label={t.erase} disabled={disabled || value === null} onPointerDown={keepFocus} onClick={erase}>
        <Icon name="erase" size={28} />
      </button>
      <button type="button" className={buttonClass('primary')} aria-label={submitLabel ?? t.done} disabled={disabled || value === null} onPointerDown={keepFocus} onClick={submit}>
        <Icon name="check" size={28} />
      </button>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(key)}
    </div>
  );
}
