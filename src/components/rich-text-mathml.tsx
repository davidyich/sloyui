import { useMemo } from 'react';
import temml from 'temml';

/** MathML generated with untrusted commands disabled; errors retain the exact editable source. */
export default function RichTextMathML({
  expression,
  display = false,
  errorLabel,
}: {
  expression: string;
  display?: boolean;
  errorLabel: string;
}) {
  const result = useMemo(() => {
    try {
      return {
        html: temml.renderToString(expression, {
          displayMode: display,
          throwOnError: true,
          strict: true,
          trust: false,
          maxSize: [20, 20],
          maxExpand: 1000,
        }),
      };
    } catch {
      return { error: true };
    }
  }, [expression, display]);
  if (result.error)
    return (
      <span className="cap-rich-formula-error" role="status">
        <code>{expression}</code>
        <span>{errorLabel}</span>
      </span>
    );
  return (
    <span
      className="cap-rich-formula-render"
      data-display={display || undefined}
      dangerouslySetInnerHTML={{ __html: result.html ?? '' }}
    />
  );
}
