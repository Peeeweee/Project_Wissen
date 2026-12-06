import React from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';

interface RichContentProps {
  content: string;
  className?: string;
  inline?: boolean;
}

/**
 * Renders Markdown (bold, italics, lists, tables, code) + LaTeX/KaTeX math ($...$ and $$...$$)
 * cleanly across quizzes, rationales, flashcards, and Voxa Tutor messages.
 */
export const RichContent: React.FC<RichContentProps> = ({
  content,
  className = '',
  inline = false,
}) => {
  if (!content) return null;

  return (
    <div
      className={`wissen-rich-content ${
        inline ? 'inline [&>p]:inline [&>p]:m-0' : 'space-y-2'
      } ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          p: ({ children }) =>
            inline ? (
              <span>{children}</span>
            ) : (
              <p className="leading-relaxed last:mb-0">{children}</p>
            ),
          ul: ({ children }) => (
            <ul className="list-disc pl-5 space-y-1 leading-relaxed">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 space-y-1 leading-relaxed">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-bold text-current">{children}</strong>
          ),
          code: ({ className: codeClass, children }) => {
            const isBlock = Boolean(codeClass && /language-/.test(codeClass));
            if (isBlock) {
              return (
                <code className="block w-full overflow-x-auto rounded-xl bg-slate-900 text-slate-100 p-3 text-xs font-mono my-2">
                  {children}
                </code>
              );
            }
            return (
              <code className="px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 text-[0.9em] font-mono">
                {children}
              </code>
            );
          },
          blockquote: ({ children }) => (
            <blockquote className="border-l-3 border-indigo-500 pl-3 py-0.5 italic opacity-90 my-2">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto my-2 rounded-xl border border-slate-200 dark:border-slate-700">
              <table className="w-full text-xs border-collapse">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 text-left font-bold border-b border-slate-200 dark:border-slate-700">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-2.5 py-1.5 border-b border-slate-100 dark:border-slate-800">
              {children}
            </td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
