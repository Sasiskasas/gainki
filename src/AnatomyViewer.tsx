import { Component, lazy, Suspense, type ComponentProps } from 'react'
import { muscles } from './exercises'

const load = () => lazy(() => import('./Anatomy'))
const initialModel = load()
type Props = ComponentProps<typeof initialModel>

// Keep the library, reports and routine editor usable if a 3D chunk fails
// to download or the browser cannot allocate a canvas.
export default class AnatomyViewer extends Component<Props> {
  state = { failed: false, Model: initialModel }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    const { selected, onSelect, coverage } = this.props
    const { failed, Model } = this.state
    if (failed) {
      return (
        <div style={{ display: 'grid', gap: 12, justifyItems: 'center', padding: 18 }}>
          <p role="status">3D anatomy is unavailable.</p>
          {onSelect ? (
            <select
              aria-label="Select a muscle"
              value={selected || ''}
              onChange={(e) => onSelect(e.target.value)}
            >
              <option value="" disabled>
                Choose muscle
              </option>
              {muscles.map((name) => (
                <option key={name} value={name}>
                  {name}
                  {coverage && ' · ' + (coverage[name] || 0)}
                </option>
              ))}
            </select>
          ) : (
            coverage && (
              <p>
                {Object.entries(coverage)
                  .filter(([, n]) => n > 0)
                  .map(([m, n]) => m + ' (' + n + ')')
                  .join(' · ')}
              </p>
            )
          )}
          <button
            type="button"
            className="btn"
            onClick={() => this.setState({ failed: false, Model: load() })}
          >
            Try again
          </button>
        </div>
      )
    }
    return (
      <Suspense
        fallback={
          <div
            className="muted"
            role="status"
            style={{ minHeight: 310, display: 'grid', placeItems: 'center' }}
          >
            Loading anatomy…
          </div>
        }
      >
        <Model {...this.props} />
      </Suspense>
    )
  }
}
