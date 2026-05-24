"use client";

import { ErrorState } from "@/components/shared/error-state";

export default function Error(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorState error={props.error} reset={props.reset} />;
}
