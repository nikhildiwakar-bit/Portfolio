import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

// `?render=...` mounts the offscreen product-photo studio used to generate images (see scripts/).
const params = new URLSearchParams(window.location.search)
const RenderStudio = params.get('render') ? lazy(() => import('./components/three/RenderStudio')) : null

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {RenderStudio ? (
      <Suspense fallback={null}>
        <RenderStudio params={params} />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
