"use client";

import { Button, type ButtonProps } from "@/components/ui/button";
import { useFormStatus } from "react-dom";

interface Props extends ButtonProps {
  pendingLabel?: string;
}

export function FormSubmit({ children, pendingLabel = "Saving...", ...props }: Props) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} aria-busy={pending} {...props}>
      {pending ? pendingLabel : children}
    </Button>
  );
}

