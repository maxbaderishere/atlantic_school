// The form for the name of a person. An empty name clears it: the site then shows the nick.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack } from "@astryxdesign/core/HStack";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import type { FormEvent, JSX } from "react";

import type { Person } from "../../core/shared/panel-api.ts";
import { useText } from "../../shared/i18n.tsx";
import { describePanelError } from "./panel-errors.ts";
import { usePanelApi } from "./use-panel-api.ts";

export interface NameDialogProps {
  person: Person;
  onClose: () => void;
  /** The server took the name; gets the person as it is now. */
  onSaved: (person: Person) => void;
}

export function NameDialog({ person, onClose, onSaved }: NameDialogProps): JSX.Element {
  const text = useText();
  const api = usePanelApi();
  const [name, setName] = useState(person.name ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const trimmed = name.trim();
      onSaved(await api.updatePerson(person.id, { name: trimmed === "" ? null : trimmed }));
    } catch (err) {
      setError(describePanelError(err, text));
      setBusy(false);
    }
  };

  return (
    <Dialog isOpen onOpenChange={(open) => (open ? undefined : onClose())} purpose="form" width={420}>
      <DialogHeader title={text.peopleNameLabel} onOpenChange={(open) => (open ? undefined : onClose())} />
      <form onSubmit={(event) => void submit(event)}>
        <VStack gap={3} padding={4}>
          <TextInput
            label={text.peopleNameLabel}
            description={text.peopleNameHint}
            autoComplete="off"
            hasAutoFocus
            value={name}
            onChange={(value) => setName(value.slice(0, 64))}
          />
          {error ? <Banner role="alert" status="error" title={error} /> : null}
          <HStack gap={2} hAlign="end">
            <Button label={text.cancel} variant="ghost" onClick={onClose} />
            <Button type="submit" variant="primary" label={text.save} isLoading={busy} />
          </HStack>
        </VStack>
      </form>
    </Dialog>
  );
}
