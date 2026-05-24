"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Bot } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { returnConversationToBot } from "./actions";

export function ReturnToBotButton({
  conversationId,
}: {
  conversationId: string;
}) {
  const t = useTranslations("conversation");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onClick() {
    startTransition(async () => {
      const result = await returnConversationToBot(conversationId);
      if (result.error) {
        toast.error(t("loadError"));
        return;
      }
      toast.success(t("returnedToBot"));
      router.refresh();
    });
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onClick}
      disabled={pending}
    >
      <Bot />
      {t("returnToBot")}
    </Button>
  );
}
