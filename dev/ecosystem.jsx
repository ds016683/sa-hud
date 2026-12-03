// Dev harness: the Ecosystem page in the HUD's own shell (sidebar left out), so it can be looked at without signing
// in. ?wrap=0 drops the page wrapper App.jsx puts around every page, to compare. Nothing is read or written.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/sa-hud.css'
import EcosystemPage from '../src/components/EcosystemPage'

const wrap = new URLSearchParams(location.search).get('wrap') !== '0'
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <div className="sa-app">
      <div className="sa-main sa-surface-dark">
        <div className="sa-content">
          {wrap ? <div className="sa-page-fill"><EcosystemPage /></div> : <EcosystemPage />}
        </div>
      </div>
    </div>
  </StrictMode>,
)
