import { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

/**
 * Renders publication-grade LaTeX mathematics offline via KaTeX.
 */
export function Tex({ math, display = false, className = '' }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(math, {
        displayMode: display,
        throwOnError: false,
        strict: false,
        trust: false,
      });
    } catch {
      return math;
    }
  }, [math, display]);

  const Tag = display ? 'div' : 'span';
  return (
    <Tag
      className={`tex-math ${display ? 'tex-display' : 'tex-inline'} ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
