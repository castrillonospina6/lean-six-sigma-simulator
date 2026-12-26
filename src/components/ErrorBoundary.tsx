import { Component, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode; scope: string }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (this.state.error) {
      return (
        <div className="feedback bad">
          <div>
            <strong>El simulador se detuvo por un error.</strong>
            <p style={{ margin: '4px 0 8px' }}>{this.state.error.message}</p>
            <button
              className="btn sm"
              onClick={() => {
                Object.keys(localStorage)
                  .filter((k) => k.startsWith(`lss-work:${this.props.scope}`))
                  .forEach((k) => localStorage.removeItem(k))
                this.setState({ error: null })
              }}
            >
              Borrar datos guardados del simulador y recargar
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
