import { lazy, Suspense, useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import Nav from './components/Nav.jsx';
import {
  Hero, Showcase, SeoContent, UpgradeSection, UPGRADE_PATH, Platforms, AppTypes, AISection, Engagements, Process, TechStack, FAQ, CTABand, Footer,
} from './components/Sections.jsx';
import ContactForm from './components/ContactForm.jsx';
import ChatWidget from './components/ChatWidget.jsx';
import ConsentBanner from './components/ConsentBanner.jsx';
import { pages, faqsFor, notFoundPage, guidesIndexPage, guidePages } from './seo.js';
import { GuidesIndex, GuideArticle, GuidesTeaser } from './components/Guides.jsx';

const Admin = lazy(() => import('./pages/Admin.jsx'));

/** Renders children only in the browser (they read localStorage), never in the prerendered HTML. */
function ClientOnly({ children }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? children : null;
}

/** Keeps <title> and the description right when the page is rendered client-side (dev server). */
function useHead(page) {
  useEffect(() => {
    document.title = page.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', page.description);
  }, [page]);
}

function Page({ page }) {
  useHead(page);
  return (
    <>
      <Nav />
      <main>
        <Hero page={page} />
        <Showcase />
        {page.path === UPGRADE_PATH && <UpgradeSection />}
        <SeoContent page={page} />
        <Platforms />
        <AppTypes />
        {page.path === '/' && <AISection />}
        <Engagements />
        {page.path === '/' && <UpgradeSection />}
        <Process />
        <TechStack />
        <ContactForm />
        <FAQ items={faqsFor(page)} />
        <GuidesTeaser />
        <CTABand />
      </main>
      <Footer />
      <ClientOnly>
        <ChatWidget />
        <ConsentBanner />
      </ClientOnly>
    </>
  );
}

/** Guides index and articles: their own layout, with the quote form and chat. */
function GuidePage({ page }) {
  useHead(page);
  return (
    <>
      <Nav home="/" />
      <main>
        {page.kind === 'guides' ? <GuidesIndex /> : <GuideArticle guide={page.guide} />}
        <ContactForm />
        <CTABand />
      </main>
      <Footer home="/" />
      <ClientOnly>
        <ChatWidget />
        <ConsentBanner />
      </ClientOnly>
    </>
  );
}

function NotFound() {
  useHead(notFoundPage);
  return (
    <>
      <Nav home="/" />
      <main className="section center" style={{ minHeight: '60vh' }}>
        <div className="container">
          <p className="eyebrow">404</p>
          <h1 className="title">This page doesn’t exist.</h1>
          <p className="subtitle">Looking for an Apple app developer or dedicated iOS developers? Start here:</p>
          <div className="explore-links">
            {Object.values(pages).map((p) => <a key={p.path} href={p.path}>{p.nav}</a>)}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/admin" element={<Admin />} />
        {Object.values(pages).map((p) => <Route key={p.path} path={p.path} element={<Page page={p} />} />)}
        {[guidesIndexPage, ...Object.values(guidePages)].map((p) => <Route key={p.path} path={p.path} element={<GuidePage page={p} />} />)}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
