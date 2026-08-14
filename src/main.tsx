import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Guard against opaque third-party cross-origin script errors (e.g. Disqus iframe constraints)
window.addEventListener('error', (event) => {
  if (
    event.message === 'Script error.' ||
    (event.filename && (event.filename.includes('disqus') || event.filename.includes('carto')))
  ) {
    event.preventDefault();
    return true;
  }
});

window.addEventListener('unhandledrejection', (event) => {
  if (event.reason && typeof event.reason.message === 'string' && event.reason.message.includes('Script error')) {
    event.preventDefault();
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

