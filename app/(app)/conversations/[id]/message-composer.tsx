"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { SendHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { sendStaffMessage } from "./actions";

export function MessageComposer({
  conversationId,
}: {
  conversationId: string;
}) {
  const t = useTranslations("conversation");
  const router = useRouter();
  const [value, setValue] = useState("");
  const [pending, startTransition] = useTransition();

  function send() {
    const content = value.trim();
    if (!content || pending) return;

    startTransition(async () => {
      const result = await sendStaffMessage(conversationId, content);
      if (result.error) {
        if (result.error !== "empty") toast.error(t("loadError"));
        return;
      }
      setValue("");
      if (result.tookOver) toast.success(t("takingOver"));
      router.refresh();
    });
  }

  return (
    <div className="sticky bottom-0 -mx-4 border-t bg-background/95 px-4 py-3 backdrop-blur supports-backdrop-filter:bg-background/80 sm:-mx-6 sm:px-6">
      <div className="flex items-end gap-2">
        <Textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={t("sendPlaceholder")}
          rows={1}
          dir="auto"
          className="max-h-40 min-h-9 flex-1 resize-none"
          onKeyDown={(e) => {
            // Enter sends; Shift+Enter inserts a newline (standard chat UX).
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <Button
          type="button"
          size="icon"
          onClick={send}
          disabled={pending || !value.trim()}
          aria-label={t("send")}
        >
          <SendHorizontal className="rtl:rotate-180" />
        </Button>
      </div>
    </div>
  );
}
