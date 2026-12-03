import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { initAnalytics } from './analytics.js';
import '@fontsource-variable/plus-jakarta-sans/wght.css';
import './styles.css';

initAnalytics();

const tree = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);

const root = document.getElementById('root');
// Public pages are prerendered at build time, so React attaches to the existing HTML.
if (root.hasChildNodes()) hydrateRoot(root, tree);
else createRoot(root).render(tree);
