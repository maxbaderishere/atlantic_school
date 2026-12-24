// The form of "about me".
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { DateInput } from "@astryxdesign/core/DateInput";
import type { DateInputProps } from "@astryxdesign/core/DateInput";
import { Field } from "@astryxdesign/core/Field";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useId } from "react";
import type { JSX } from "react";

import { useText } from "../../../shared/i18n.tsx";
import type { AboutFormViewProps, AboutValues } from "./contract.ts";
import { useIsPhone } from "./ProfileRow.tsx";

const NAME_MAX = 64;
type ISODateString = NonNullable<DateInputProps["value"]>;

const FIRST_DAY: ISODateString = "1900-01-01";

export function AboutFormView({
  values,
  change,
  isStudent,
  today,
  error,
  isBusy,
  submit,
  cancel,
}: AboutFormViewProps): JSX.Element {
  const text = useText();
  // Three words have to fit in the width of a small phone
  const segment = useIsPhone() ? { paddingInline: "var(--spacing-1)" } : undefined;
  const genderId = useId();
  return (
    <form
      aria-label={text.aboutTitle}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <VStack gap={5} maxWidth="24rem">
        <TextInput
          label={text.aboutName}
          size="lg"
          hasAutoFocus
          autoComplete="off"
          hasSpellCheck={false}
          value={values.name}
          onChange={(name) => change({ name: name.slice(0, NAME_MAX) })}
          isReadOnly={isBusy}
        />
        {isStudent ? (
          <>
            <DateInput
              label={text.aboutBirth}
              size="lg"
              // Typed or picked by year: the calendar of Astryx goes back month by month
              presentation="native"
              min={FIRST_DAY}
              max={today as ISODateString}
              value={values.birthDate === "" ? undefined : (values.birthDate as ISODateString)}
              onChange={(birthDate) => change({ birthDate: birthDate ?? "" })}
              width="13rem"
            />
            <Field label={text.aboutGender} inputID={genderId} isGroupLabel>
              <SegmentedControl
                id={genderId}
                label={text.aboutGender}
                size="lg"
                layout="hug"
                value={values.gender}
                onChange={(gender) => change({ gender: gender as AboutValues["gender"] })}
              >
                <SegmentedControlItem value="boy" style={segment} label={text.genderBoy} />
                <SegmentedControlItem value="girl" style={segment} label={text.genderGirl} />
                <SegmentedControlItem value="none" style={segment} label={text.genderNone} />
              </SegmentedControl>
            </Field>
          </>
        ) : null}
        {error ? <Banner role="alert" status="error" title={error} /> : null}
        <HStack gap={2} wrap="wrap">
          <Button type="submit" variant="primary" size="lg" label={text.save} isLoading={isBusy} />
          <Button variant="ghost" size="lg" label={text.cancel} isDisabled={isBusy} onClick={cancel} />
        </HStack>
      </VStack>
    </form>
  );
}
