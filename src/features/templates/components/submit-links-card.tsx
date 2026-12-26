"use client";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CircleAlert, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldError, Label, Textarea } from "@/components/ui/input";
import { submitTemplatesAction, submitTemplatesForMemberAction } from "../actions";
import { extractCapcutLinks, TEAM_TAG } from "@/lib/capcut-links";
import { LINKS_PER_CALL, MAX_LINKS_PER_SUBMIT, type SubmitResult } from "../schemas";

/**
 * Paste box for CapCut template links. With `memberId` an admin adds the links for that member
 * (docs/01-scope.md §12.3); the same checks apply.
 */
export function SubmitLinksCard({ memberId, memberName }: { memberId?: string; memberName?: string } = {}) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [sent, setSent] = useState<number | null>(null);
  const [results, setResults] = useState<SubmitResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const links = useMemo(() => extractCapcutLinks(text), [text]);

  async function submit() {
    setError(null);
    setResults([]);
    if (links.length === 0) {
      setError("Chưa thấy link CapCut nào. Hãy dán link mẫu bạn vừa sao chép.");
      return;
    }
    if (links.length > MAX_LINKS_PER_SUBMIT) {
      setError(`Mỗi lần gửi tối đa ${MAX_LINKS_PER_SUBMIT} link, bạn đang dán ${links.length} link.`);
      return;
    }

    const collected: SubmitResult[] = [];
    setSent(0);
    try {
      for (let start = 0; start < links.length; start += LINKS_PER_CALL) {
        const batch = links.slice(start, start + LINKS_PER_CALL);
        const result = memberId
          ? await submitTemplatesForMemberAction({ userId: memberId, links: batch })
          : await submitTemplatesAction({ links: batch });
        if (!result.ok) {
          setError(result.error.message);
          break;
        }
        collected.push(...result.data);
        setResults([...collected]);
        setSent(collected.length);
      }
    } catch {
      setError("Mất kết nối khi đang gửi. Hãy bấm gửi lại.");
    } finally {
      setSent(null);
      // Keep only what still needs attention, so sending again retries just those links.
      const settled = new Set(
        collected.filter((item) => item.status === "added" || item.status === "duplicate").map((item) => item.link),
      );
      setText(links.filter((link) => !settled.has(link)).join("\n"));
      await queryClient.invalidateQueries({ queryKey: ["templates"] });
    }
  }

  const added = results.filter((item) => item.status === "added").length;

  return (
    <Card>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div>
          <Label htmlFor="template-links">{memberName ? `Link mẫu của ${memberName}` : "Link mẫu của bạn"}</Label>
          <Textarea
            id="template-links"
            rows={3}
            value={text}
            disabled={sent !== null}
            aria-invalid={error !== null}
            aria-describedby={error ? "template-links-error" : "template-links-hint"}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Dán link chép từ app CapCut, mỗi dòng một mẫu"
            onChange={(event) => {
              setText(event.target.value);
              setError(null);
            }}
          />
          <FieldError id="template-links-error">{error ?? undefined}</FieldError>
          <p id="template-links-hint" className="mt-1.5 text-caption text-muted">
            {links.length > 0
              ? `Tìm thấy ${links.length} link.`
              : `Trong CapCut, bấm Chia sẻ → Sao chép liên kết. Chỉ mẫu có ${TEAM_TAG} được tính.`}
          </p>
        </div>
        <Button type="submit" className="w-full sm:w-auto sm:self-start" loading={sent !== null}>
          {sent === null ? <Plus aria-hidden /> : null}
          {sent === null ? "Gửi mẫu" : `Đang đọc ${sent}/${links.length} link`}
        </Button>
      </form>

      {results.length > 0 ? (
        <div className="mt-4 border-t border-line pt-3" role="status">
          <p className="text-sm font-semibold text-ink">
            Đã thêm {added}/{results.length} mẫu
          </p>
          <ul className="mt-2 flex flex-col gap-2">
            {results.map((item) => {
              const good = item.status === "added" || item.status === "duplicate";
              return (
                <li key={item.link} className="flex items-start gap-2 text-sm">
                  {good ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success-ink" aria-hidden />
                  ) : (
                    <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden />
                  )}
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-ink">{item.title || item.link}</span>
                    <span className="block text-body">{item.message}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}
