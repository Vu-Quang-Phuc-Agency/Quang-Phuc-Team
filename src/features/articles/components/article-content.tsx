import type { ReactNode } from "react";
import { parseArticleBody } from "../parse-article";
import { fileImageUrl } from "@/lib/image-url";

/** Attached files that may be shown inside the body, by file id. Anything else is not rendered. */
export type InlineMedia = Record<string, "image" | "video">;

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
export function ArticleContent({ body, media = {} }: { body: string; media?: InlineMedia }) {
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
                start={block.start}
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
          case "media": {
            const kind = media[block.fileId];
            if (!kind) return null;
            const src = kind === "image" ? fileImageUrl(block.fileId, 1080) : `/api/files/${block.fileId}`;
            return (
              <figure key={index} className="my-1 flex flex-col items-center gap-1.5">
                {kind === "video" ? (
                  <video
                    src={src}
                    controls
                    playsInline
                    preload="metadata"
                    aria-label={block.caption || "Video minh họa"}
                    className="max-h-[70vh] max-w-full rounded-lg border border-line bg-surface"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- our own file route
                  <img
                    src={src}
                    alt={block.caption}
                    loading="lazy"
                    decoding="async"
                    className="max-h-[70vh] max-w-full rounded-lg border border-line bg-surface object-contain"
                  />
                )}
                {block.caption ? (
                  <figcaption className="text-center text-caption text-muted">{block.caption}</figcaption>
                ) : null}
              </figure>
            );
          }
        }
      })}
    </div>
  );
}
