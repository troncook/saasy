"use client";

import { createClientAction, deleteClientFormAction, updateClientAction } from "@/app/actions";
import { FormSubmit } from "@/components/form-submit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useFormState } from "react-dom";

export function NewClientForm() {
  const [state, formAction] = useFormState(createClientAction, { error: null });
  return (
    <form action={formAction} className="space-y-3">
      {state?.error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</div>}
      <div className="space-y-1">
        <Label>Name</Label>
        <Input name="name" required placeholder="Client name" />
      </div>
      <div className="space-y-1">
        <Label>Notes</Label>
        <Textarea name="notes" placeholder="Optional notes" />
      </div>
      <FormSubmit className="w-full" pendingLabel="Creating...">
        Create client
      </FormSubmit>
    </form>
  );
}

export function EditClientCard({ client }: { client: { id: string; name: string; notes: string | null } }) {
  const [state, formAction] = useFormState(updateClientAction, { error: null });
  const [deleteState, deleteAction] = useFormState(deleteClientFormAction, { error: null });
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{client.name}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {state?.error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</div>}
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="id" value={client.id} />
          <div className="space-y-1">
            <Label>Name</Label>
            <Input name="name" defaultValue={client.name} required />
          </div>
          <div className="space-y-1">
            <Label>Notes</Label>
            <Textarea name="notes" defaultValue={client.notes || ""} />
          </div>
          <FormSubmit size="sm" pendingLabel="Saving...">
            Save
          </FormSubmit>
        </form>
        <form action={deleteAction}>
          <input type="hidden" name="id" value={client.id} />
          {deleteState?.error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{deleteState.error}</div>}
          <FormSubmit variant="destructive" size="sm" pendingLabel="Deleting...">
            Delete
          </FormSubmit>
        </form>
      </CardContent>
    </Card>
  );
}

