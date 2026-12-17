import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { registerServiceWorker } from './services/pwa.js';

registerServiceWorker();

document.addEventListener('wheel', () => {
  const active = document.activeElement;
  if (active && active.tagName === 'INPUT' && active.type === 'number') active.blur();
}, { passive: true });
document.addEventListener('keydown', (event) => {
  if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && event.target?.tagName === 'INPUT' && event.target.type === 'number') {
    event.preventDefault();
  }
});

createRoot(document.getElementById('root')).render(<App/>);
