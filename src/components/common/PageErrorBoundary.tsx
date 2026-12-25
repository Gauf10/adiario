import { Component, type ReactNode } from 'react'

/** Si una página no carga, avisa sin dejar toda la app en blanco. */
export default class PageErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="page-loading">
        <p>No se pudo abrir esta página. Revisá la conexión y recargá.</p>
        <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => window.location.reload()}>
          Recargar
        </button>
      </div>
    )
  }
}
