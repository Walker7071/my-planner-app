import { Component } from 'react';
import { Button } from './ui';

/**
 * Keeps an error to the part it happened in. Without `onError` a message takes the place of that part; with it the part simply
 * vanishes. `whole` is for the entire window, where not even the menu is left.
 */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error: error ?? new Error('Unknown') };
  }

  componentDidCatch(error) {
    this.props.onError?.(error);
  }

  render() {
    const { error } = this.state;
    const { children, onError, whole } = this.props;
    if (!error) return children;
    if (onError) return null;
    return (
      <div className={whole ? 'boot' : 'boot in-page'} role="alert">
        <h1>{whole ? 'Something went wrong' : 'This page has stopped working'}</h1>
        <p>Your data is safe. {whole ? 'Load the window again to go on.' : 'The other pages still work.'}</p>
        <div className="button-row">
          <Button primary onClick={() => (whole ? window.location.assign('/') : this.setState({ error: null }))}>{whole ? 'Load again' : 'Try again'}</Button>
          {!whole && <Button onClick={() => window.location.reload()}>Reload the window</Button>}
        </div>
        <details className="folded"><summary>What happened</summary><pre>{String(error.stack ?? error)}</pre></details>
      </div>
    );
  }
}
