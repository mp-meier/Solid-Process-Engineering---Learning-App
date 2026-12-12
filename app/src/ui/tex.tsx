// KaTeX-Darstellung: Formeln zwischen $…$ (inline) bzw. $$…$$ (abgesetzt), \$ für ein Dollarzeichen.

import katex from 'katex';
import { useMemo } from 'preact/hooks';

const OPTIONS: katex.KatexOptions = {
  throwOnError: false,
  strict: 'ignore',
  // \htmlData und \htmlClass markieren Lücken in Lückenformeln. Inhalte stammen aus dem Repo.
  trust: (ctx) => ctx.command === '\\htmlData' || ctx.command === '\\htmlClass',
};

const cache = new Map<string, string>();

export function texToHtml(tex: string, displayMode = false): string {
  const key = `${displayMode ? 'D' : 'I'}${tex}`;
  let html = cache.get(key);
  if (html === undefined) {
    html = katex.renderToString(tex, { ...OPTIONS, displayMode });
    if (cache.size > 500) cache.clear();
    cache.set(key, html);
  }
  return html;
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function textToHtml(text: string): string {
  const re = /\\\$|\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g;
  let out = '';
  let last = 0;
  for (const m of text.matchAll(re)) {
    out += escapeHtml(text.slice(last, m.index)).replace(/\n/g, '<br>');
    if (m[0] === '\\$') out += '$';
    else if (m[1] !== undefined) out += texToHtml(m[1], true);
    else out += texToHtml(m[2]);
    last = m.index + m[0].length;
  }
  out += escapeHtml(text.slice(last)).replace(/\n/g, '<br>');
  return out;
}

/** Fließtext mit eingebetteten Formeln. */
export function Tex({ text, class: cls }: { text: string; class?: string }) {
  const html = useMemo(() => textToHtml(text), [text]);
  return <span class={cls} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Reine Formel (ohne $). */
export function Formula({ tex, display = false, class: cls }: { tex: string; display?: boolean; class?: string }) {
  const html = useMemo(() => texToHtml(tex, display), [tex, display]);
  return <span class={cls} dangerouslySetInnerHTML={{ __html: html }} />;
}
