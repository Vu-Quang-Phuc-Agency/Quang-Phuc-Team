import type { ReactNode } from "react";
import { parseArticleBody } from "../parse-article";

function inline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenPattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  let lastIndex = 0;
  let key = 0;
  for (let match = tokenPattern.exec(text); match; match = tokenPattern.exec(text)) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    const token = match[0];
    if (token.startsWith("**")) {
      nodes.push(<strong key={key++}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`")) {
      nodes.push(
        <code key={key++} className="rounded-xs bg-surface px-1.5 py-0.5 font-mono text-[0.9em] text-ink">
          {token.slice(1, -1)}
        </code>,
      );
    } else {
      const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(token);
      nodes.push(
        link ? (
          <a
            key={key++}
            href={link[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-brand-ink underline underline-offset-2"
          >
            {link[1]}
          </a>
        ) : (
          token
        ),
      );
    }
    lastIndex = tokenPattern.lastIndex;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

/** Small, safe subset of Markdown rendered as React nodes (no innerHTML). */
export function ArticleContent({ body }: { body: string }) {
  return (
    <div className="flex flex-col gap-3">
      {parseArticleBody(body).map((block, index) => {
        switch (block.type) {
          case "heading": {
            const className =
              block.level === 1
                ? "text-h1 font-bold"
                : block.level === 2
                  ? "text-h2 font-bold"
                  : "text-h3 font-semibold";
            return (
              <p key={index} className={`${className} mt-2 text-ink`}>
                {inline(block.text)}
              </p>
            );
          }
          case "paragraph":
            return (
              <p key={index} className="text-base leading-relaxed text-body">
                {inline(block.text)}
              </p>
            );
          case "list":
            return block.ordered ? (
              <ol
                key={index}
                className="flex list-decimal flex-col gap-1.5 pl-5 text-base text-body marker:font-semibold marker:text-brand-ink"
              >
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>{inline(item)}</li>
                ))}
              </ol>
            ) : (
              <ul
                key={index}
                className="flex list-disc flex-col gap-1.5 pl-5 text-base text-body marker:text-brand-ink"
              >
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>{inline(item)}</li>
                ))}
              </ul>
            );
          case "quote":
            return (
              <blockquote
                key={index}
                className="border-l-4 border-brand/40 bg-brand-tint/50 px-4 py-2 text-base text-body"
              >
                {inline(block.text)}
              </blockquote>
            );
          case "divider":
            return <hr key={index} className="my-2 border-line" />;
        }
      })}
    </div>
  );
}
