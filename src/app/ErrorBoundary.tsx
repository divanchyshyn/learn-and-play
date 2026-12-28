import { Component } from 'react';
import type { ReactNode } from 'react';
import { Button } from '../ui';
import { Message } from './Message';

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
    if (!this.state.failed) return this.props.children;
    return (
      <Message title="Noe stoppet opp" text="Kronene dine er trygge.">
        <Button look="primary" onClick={() => window.location.reload()}>Prøv igjen</Button>
      </Message>
    );
  }
}
