// Blockly's own questions (the name of a variable, "delete it?", "the name is taken") in the school's
// dialogs: Blockly's built-in <dialog> has no styles of the school.
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack } from "@astryxdesign/core/HStack";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, JSX } from "react";

import { useText } from "../../shared/i18n.tsx";
import { KIT } from "./blockly-kit.ts";

type Question =
  | { kind: "prompt"; message: string; initial: string; answer: (value: string | null) => void }
  | { kind: "confirm"; message: string; answer: (agreed: boolean) => void }
  | { kind: "alert"; message: string; answer: () => void };

/** Shows the questions of Blockly while it is mounted. */
export function BlocklyDialogs(): JSX.Element | null {
  const [asked, setAsked] = useState<{ id: number; question: Question } | null>(null);
  const releaseFocus = useRef<(() => void) | null>(null);

  useEffect(() => {
    const { dialog } = KIT.Blockly;
    let id = 0;
    const ask = (question: Question): void => {
      const focus = KIT.Blockly.getFocusManager();
      if (!focus.ephemeralFocusTaken()) {
        // Blockly leaves the focus alone until the release. It focuses the element it is given, so it
        // gets a detached one: the dialog moves the focus inside by itself.
        releaseFocus.current = focus.takeEphemeralFocus(document.createElement("div"));
      }
      setAsked({ id: ++id, question });
    };
    dialog.setPrompt((message, initial, answer) => ask({ kind: "prompt", message, initial, answer }));
    dialog.setConfirm((message, answer) => ask({ kind: "confirm", message, answer }));
    dialog.setAlert((message, answer) => ask({ kind: "alert", message, answer: () => answer?.() }));
    return () => {
      dialog.setPrompt();
      dialog.setConfirm();
      dialog.setAlert();
      releaseFocus.current?.();
      releaseFocus.current = null;
    };
  }, []);

  // Only after the last dialog has closed: the page behind a modal dialog cannot take the focus
  useEffect(() => {
    if (!asked) {
      releaseFocus.current?.();
      releaseFocus.current = null;
    }
  }, [asked]);

  if (!asked) {
    return null;
  }
  // An answer may ask the next question at once (a taken name), so the dialog closes before it
  return <QuestionDialog key={asked.id} question={asked.question} onClose={() => setAsked(null)} />;
}

interface QuestionDialogProps {
  question: Question;
  onClose: () => void;
}

function QuestionDialog({ question, onClose }: QuestionDialogProps): JSX.Element {
  const text = useText();
  const [value, setValue] = useState(question.kind === "prompt" ? question.initial : "");
  const input = useRef<HTMLInputElement>(null);
  const title = question.message.replace(/:\s*$/, "");

  // hasAutoFocus alone is not enough in StrictMode: the header's effect runs twice and takes the focus
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  const finish = (agreed: boolean): void => {
    onClose();
    if (question.kind === "prompt") {
      question.answer(agreed ? value : null);
    } else if (question.kind === "confirm") {
      question.answer(agreed);
    } else {
      question.answer();
    }
  };
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    finish(true);
  };
  const onOpenChange = (open: boolean): void => (open ? undefined : finish(false));

  return (
    <Dialog isOpen onOpenChange={onOpenChange} purpose="form" width={420}>
      <DialogHeader title={title} onOpenChange={onOpenChange} />
      <form onSubmit={submit}>
        <VStack gap={3} padding={4}>
          {question.kind === "prompt" ? (
            <TextInput
              label={title}
              isLabelHidden
              autoComplete="off"
              hasAutoFocus
              ref={input}
              value={value}
              onChange={setValue}
            />
          ) : null}
          <HStack gap={2} hAlign="end">
            {question.kind === "alert" ? null : (
              <Button label={text.cancel} variant="ghost" onClick={() => finish(false)} />
            )}
            {question.kind === "confirm" ? (
              // Blockly confirms only deleting: blocks or a variable in use
              <Button type="submit" variant="destructive" label={text.delete} />
            ) : (
              <Button type="submit" variant="primary" label={text.done} />
            )}
          </HStack>
        </VStack>
      </form>
    </Dialog>
  );
}
