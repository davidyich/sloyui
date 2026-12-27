import { lazy, Suspense } from 'react';
import { useTranslate } from './locale.js';

const RichTextMathML = /* @__PURE__ */ lazy(() => import('./rich-text-mathml.js'));

/** Keeps the renderer out of ordinary editor bundles and retains readable source during loading/SSR. */
export function RichTextFormula({ expression, display = false }: { expression: string; display?: boolean }) {
  const t = useTranslate();
  return (
    <Suspense
      fallback={
        <code className="cap-rich-formula-source" aria-label={t('Исходный текст формулы', 'Formula source')}>
          {expression}
        </code>
      }
    >
      <RichTextMathML
        expression={expression}
        display={display}
        errorLabel={t('Не удалось отобразить формулу', 'Unable to render formula')}
      />
    </Suspense>
  );
}
