// A password with an eye that shows it.
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { InputGroup } from "@astryxdesign/core/InputGroup";
import { TextInput } from "@astryxdesign/core/TextInput";
import type { TextInputProps } from "@astryxdesign/core/TextInput";
import { Eye, EyeOff } from "lucide-react";
import type { JSX } from "react";

import { useText } from "../shared/i18n.tsx";

type Props = Pick<
  TextInputProps,
  "label" | "value" | "onChange" | "status" | "autoComplete" | "hasAutoFocus" | "isReadOnly" | "htmlName"
> & { isShown: boolean; flipShown: () => void };

export function SecretInput({ label, status, isShown, flipShown, ...input }: Props): JSX.Element {
  const text = useText();
  return (
    <InputGroup label={label} size="lg" status={status}>
      <TextInput
        {...input}
        label={label}
        isLabelHidden
        type={isShown ? "text" : "password"}
        autoCapitalize="none"
        hasAutoCorrect={false}
        hasSpellCheck={false}
      />
      <Button
        label={text.showPasswords}
        isIconOnly
        icon={<Icon icon={isShown ? EyeOff : Eye} size="sm" />}
        aria-pressed={isShown}
        onClick={flipShown}
      />
    </InputGroup>
  );
}
