"use client";

import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";

type ForumMarkdownBodyProps = {
  source: string;
  className?: string;
};

/**
 * 论坛正文 Markdown 渲染（标题、列表、链接、代码块等）。
 */
export function ForumMarkdownBody({ source, className = "" }: ForumMarkdownBodyProps) {
  const components: Components = {
    h1: ({ children }) => <h1 className="mt-4 text-xl font-semibold text-slate-50 first:mt-0">{children}</h1>,
    h2: ({ children }) => <h2 className="mt-4 text-lg font-semibold text-slate-100 first:mt-0">{children}</h2>,
    h3: ({ children }) => <h3 className="mt-3 text-base font-semibold text-slate-200">{children}</h3>,
    p: ({ children }) => <p className="mt-2 first:mt-0">{children}</p>,
    ul: ({ children }) => <ul className="mt-2 list-disc space-y-1 pl-5 first:mt-0">{children}</ul>,
    ol: ({ children }) => <ol className="mt-2 list-decimal space-y-1 pl-5 first:mt-0">{children}</ol>,
    li: ({ children }) => <li className="leading-relaxed">{children}</li>,
    a: ({ href, children }) => (
      <a
        href={href}
        target="_blank"
        rel="noreferrer noopener"
        className="font-medium text-sky-400 underline-offset-2 hover:text-sky-300 hover:underline"
      >
        {children}
      </a>
    ),
    code: ({ className: codeClass, children }) => {
      const isBlock = !!codeClass?.includes("language-");
      if (isBlock) {
        return (
          <code className="my-2 block overflow-x-auto rounded-lg border border-slate-700/80 bg-slate-950/80 p-3 text-xs text-amber-100/90">
            {children}
          </code>
        );
      }
      return (
        <code className="rounded bg-slate-800/90 px-1 py-0.5 font-mono text-[0.9em] text-amber-200/95">{children}</code>
      );
    },
    pre: ({ children }) => <pre className="my-2 overflow-x-auto first:mt-0">{children}</pre>,
    blockquote: ({ children }) => (
      <blockquote className="mt-2 border-l-2 border-amber-500/50 pl-3 text-slate-400 italic first:mt-0">{children}</blockquote>
    ),
    hr: () => <hr className="my-4 border-slate-700/60" />,
    strong: ({ children }) => <strong className="font-semibold text-slate-100">{children}</strong>,
  };

  return (
    <div className={`text-sm leading-relaxed text-slate-300 ${className}`.trim()}>
      <ReactMarkdown components={components}>{source || ""}</ReactMarkdown>
    </div>
  );
}
