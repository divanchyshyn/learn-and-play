import { Component } from 'react';
import type { ReactNode } from 'react';
import { useWords } from '../language/useLanguage';
import { Button } from '../ui';
import { Message } from './Message';
import { WORDS } from './words';

function Stopped() {
  const { title, text, again } = useWords(WORDS).stopped;
  return (
    <Message title={title} text={text}>
      <Button look="primary" onClick={() => window.location.reload()}>{again}</Button>
    </Message>
  );
}

/**
 * Catches a page that crashed or could not be loaded. Loading again also helps
 * when a new release has replaced the files this tab was going to load.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? <Stopped /> : this.props.children;
  }
}
