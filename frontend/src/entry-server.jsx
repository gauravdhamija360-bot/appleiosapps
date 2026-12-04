// Build-time renderer: scripts/prerender.mjs turns each page into static HTML for search engines.
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import App from './App.jsx';

export { pages, allPages, notFoundPage, headTags, SITE_URL } from './seo.js';

export function render(url) {
  return renderToString(<StaticRouter location={url}><App /></StaticRouter>);
}
