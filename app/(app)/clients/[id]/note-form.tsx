"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { addClientNote } from "../actions";

export function NoteForm({ clientId }: { clientId: string }) {
  const t = useTranslations("clientDetail");
  const tc = useTranslations("common");
  const router = useRouter();
  const [value, setValue] = useState("");
  const [pending, startTransition] = useTransition();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function submit() {
    const note = value.trim();
    if (!note) return;

    startTransition(async () => {
      const result = await addClientNote(clientId, note);
      if (result.error) {
        if (result.error !== "empty") toast.error(result.error);
        return;
      }
      toast.success(t("noteAdded"));
      setValue("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <Textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={t("addNote")}
        rows={2}
        onKeyDown={(e) => {
          // Cmd/Ctrl+Enter submits, matching the message composer elsewhere.
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            submit();
          }
        }}
      />
      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          onClick={submit}
          disabled={pending || !value.trim()}
        >
          {pending ? tc("saving") : t("addNote")}
        </Button>
      </div>
    </div>
  );
}
