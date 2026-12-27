import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LocaleProvider } from '../src';
import VisualFeedback from './VisualFeedback';
import { catalogAPI } from './catalog-channel';

function readPage() {
  return { route: location.hash, locale: document.documentElement.lang === 'en' ? 'en' as const : 'ru' as const };
}

function StandaloneFeedback() {
  const [admin, setAdmin] = useState(false);
  const [versions, setVersions] = useState<Record<string, string>>();
  const [page, setPage] = useState(readPage);
  useEffect(() => {
    let active: AbortController | undefined;
    const refresh = async () => {
      active?.abort();
      const controller = new AbortController();
      active = controller;
      const options = { signal: controller.signal, cache: 'no-store' as const };
      let verified = false;
      try {
        const session = await fetch(catalogAPI('/api/catalog/session'), options);
        const authorized = session.ok && (await session.json()).admin === true;
        if (controller.signal.aborted) return;
        verified = true;
        setAdmin(authorized);
        if (!authorized) return;
        const state = await fetch(catalogAPI('/api/catalog/state'), options);
        if (state.ok) {
          const result = await state.json();
          if (!controller.signal.aborted) setVersions(result.componentVersions);
        }
      } catch {
        // Version metadata can fall back to the registry when the state endpoint fails.
        if (!controller.signal.aborted && !verified) setAdmin(false);
      }
    };
    const sync = () => setPage(readPage());
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    window.addEventListener('hashchange', sync);
    window.addEventListener('focus', refresh);
    void refresh();
    return () => {
      active?.abort();
      observer.disconnect();
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  return admin ? <LocaleProvider locale={page.locale}>
    <VisualFeedback route={page.route} versions={versions} />
  </LocaleProvider> : null;
}

/** Mount into a dedicated host in a prebuilt catalogue that already loads the kit's styles. */
export function mountVisualFeedback(host: HTMLElement) {
  const root = createRoot(host);
  root.render(<StandaloneFeedback />);
  return () => root.unmount();
}
