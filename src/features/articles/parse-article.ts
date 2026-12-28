export type ArticleBlock =
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; start: number; items: string[] }
  | { type: "quote"; text: string }
  | { type: "divider" }
  | { type: "media"; fileId: string; caption: string };

/** One line `![caption](<file uuid>)` places an attached image or video inside the article. */
const MEDIA_LINE = /^!\[([^\]]*)\]\(([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)\s*$/i;

/** The text an editor inserts to place an attachment in the body. */
export function mediaToken(fileId: string, caption: string) {
  return `![${caption.replace(/[\[\]\n]/g, " ").trim()}](${fileId})`;
}

/** Ids of every attachment placed inline in the body, in order. */
export function inlineMediaIds(body: string): string[] {
  return body
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => MEDIA_LINE.exec(line.trim())?.[2]?.toLowerCase())
    .filter((id): id is string => Boolean(id));
}

/** Removes the inline placement of one attachment (used when the attachment is removed). */
export function removeMediaLines(body: string, fileId: string): string {
  return body
    .replace(/\r\n/g, "\n")
    .split("\n")
    .filter((line) => MEDIA_LINE.exec(line.trim())?.[2]?.toLowerCase() !== fileId.toLowerCase())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}

function isBlockStart(line: string) {
  return (
    /^#{1,3}\s/.test(line) ||
    /^[-*]\s/.test(line) ||
    /^\d+\.\s/.test(line) ||
    line.startsWith("> ") ||
    line.trim() === "---" ||
    MEDIA_LINE.test(line.trim())
  );
}

/** Parses the lightweight Markdown subset used by article bodies into ordered blocks. */
export function parseArticleBody(body: string): ArticleBlock[] {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const blocks: ArticleBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (/^#{1,3}\s/.test(line)) {
      const level = (line.match(/^#+/)?.[0].length ?? 1) as 1 | 2 | 3;
      blocks.push({ type: "heading", level, text: line.replace(/^#+\s+/, "") });
      index += 1;
      continue;
    }

    const media = MEDIA_LINE.exec(line.trim());
    if (media) {
      blocks.push({ type: "media", fileId: media[2].toLowerCase(), caption: media[1].trim() });
      index += 1;
      continue;
    }

    if (line.trim() === "---") {
      blocks.push({ type: "divider" });
      index += 1;
      continue;
    }

    if (/^[-*]\s/.test(line) || /^\d+\.\s/.test(line)) {
      const ordered = /^\d+\.\s/.test(line);
      const pattern = ordered ? /^\d+\.\s+/ : /^[-*]\s+/;
      // Keep the written number so a list split by an image or video continues counting.
      const start = ordered ? Number.parseInt(line, 10) : 1;
      const items: string[] = [];
      while (index < lines.length && pattern.test(lines[index])) {
        items.push(lines[index].replace(pattern, ""));
        index += 1;
      }
      blocks.push({ type: "list", ordered, start, items });
      continue;
    }

    if (line.startsWith("> ")) {
      const quotes: string[] = [];
      while (index < lines.length && lines[index].startsWith("> ")) {
        quotes.push(lines[index].slice(2));
        index += 1;
      }
      blocks.push({ type: "quote", text: quotes.join(" ") });
      continue;
    }

    const paragraph: string[] = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) {
      paragraph.push(lines[index]);
      index += 1;
    }
    blocks.push({ type: "paragraph", text: paragraph.join(" ") });
  }

  return blocks;
}
