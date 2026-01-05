"use client";

import { createProjectAction } from "@/app/actions";
import { FormSubmit } from "@/components/form-submit";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useFormState } from "react-dom";

export function CreateProjectForm({ clients }: { clients: { id: string; name: string }[] }) {
  const [state, formAction] = useFormState(createProjectAction, { error: null });
  return (
    <form action={formAction} className="space-y-3">
      {state?.error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</div>}
      <div className="space-y-1">
        <Label>Project name</Label>
        <Input name="name" required placeholder="Q2 Assessment" />
      </div>
      <div className="space-y-1">
        <Label>Framework</Label>
        <Select name="framework" defaultValue="CMMC_L1" required>
          <option value="CMMC_L1">CMMC Level 1</option>
          <option value="CMMC_L2">CMMC Level 2 (sample set)</option>
        </Select>
      </div>
      <div className="space-y-1">
        <Label>Client (optional)</Label>
        <Select name="clientId" defaultValue="">
          <option value="">—</option>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex items-center gap-2">
        <input type="checkbox" id="isTemplate" name="isTemplate" className="h-4 w-4" />
        <Label htmlFor="isTemplate" className="text-sm font-normal">
          Save as template
        </Label>
      </div>
      <FormSubmit className="w-full" pendingLabel="Creating...">
        Create project
      </FormSubmit>
    </form>
  );
}

