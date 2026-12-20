import { Children, isValidElement, useState, type ReactElement, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';

export function CopyButton({ text, label = 'Copiar' }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setOk(true);
          setTimeout(() => setOk(false), 1500);
        } catch { /* sem permissão */ }
      }}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-400 hover:bg-ink-700 hover:text-white"
    >
      {ok ? <Check size={14} /> : <Copy size={14} />}
      {ok ? 'Copiado' : label}
    </button>
  );
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const el = Children.toArray(children)[0];
  let text = '';
  let lang = '';
  if (isValidElement(el)) {
    const p = (el as ReactElement<{ className?: string; children?: ReactNode }>).props;
    text = String(p.children ?? '').replace(/\n$/, '');
    lang = /language-([\w-]+)/.exec(p.className ?? '')?.[1] ?? '';
  }
  return (
    <div className="overflow-hidden rounded-xl border border-ink-600 bg-ink-950">
      <div className="flex items-center justify-between border-b border-ink-700 bg-ink-800 px-3 py-1">
        <span className="text-xs text-slate-400">{lang || 'código'}</span>
        <CopyButton text={text} label="Copiar código" />
      </div>
      <pre className="overflow-x-auto p-3 text-sm"><code>{text}</code></pre>
    </div>
  );
}

export function Markdown({ children }: { children: string }) {
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre: ({ children: c }) => <CodeBlock>{c}</CodeBlock>,
          a: ({ children: c, href }) => <a href={href} target="_blank" rel="noopener noreferrer">{c}</a>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
