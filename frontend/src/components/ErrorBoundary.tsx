import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from './Button'

interface State {
  hasError: boolean
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Lingua UI error boundary caught:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-paper p-6">
          <div className="lingua-card max-w-md space-y-4 text-center">
            <h1 className="font-display text-2xl font-bold text-ink">
              Something went wrong
            </h1>
            <p className="text-base text-ink-muted">
              Lingua ran into an unexpected display error. Reloading usually fixes it.
            </p>
            <Button variant="primary" fullWidth onClick={() => window.location.reload()}>
              Reload Lingua
            </Button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
