import { Component } from 'react';

/** Isolates WebGL / lazy 3D rendering errors so non-WebGL fallbacks or page content remain usable. */
export default class CanvasErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    if (typeof this.props.onError === 'function') {
      this.props.onError();
    }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? null;
    }
    return this.props.children;
  }
}
