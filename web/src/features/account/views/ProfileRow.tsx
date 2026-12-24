// A row of the profile: its name on the left, the value or a form next to it; one under another on a phone.
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import type { JSX, ReactNode } from "react";

export function useIsPhone(): boolean {
  return useMediaQuery("(max-width: 48rem)");
}

/** The title of a sheet of the profile. */
export function ProfileHeading({ children }: { children: ReactNode }): JSX.Element {
  return (
    <Heading level={2} style={{ fontSize: "1.3rem", fontWeight: 680, letterSpacing: "-0.03em" }}>
      {children}
    </Heading>
  );
}

interface RowProps {
  label: string;
  /** The button at the end. */
  end?: ReactNode;
  children: ReactNode;
}

export function ProfileRow({ label, end, children }: RowProps): JSX.Element {
  const isPhone = useIsPhone();
  const name = (
    <Text
      color="secondary"
      style={{ fontSize: "1rem", width: isPhone ? undefined : "12.5rem", flexShrink: 0 }}
    >
      {label}
    </Text>
  );
  const value = <VStack style={{ flex: "1 1 0", minWidth: 0 }}>{children}</VStack>;
  return (
    <HStack justify="between" align={isPhone ? "start" : "center"} gap={4}>
      {isPhone ? (
        <VStack gap={1} style={{ flex: "1 1 0", minWidth: 0 }}>
          {name}
          {children}
        </VStack>
      ) : (
        <HStack gap={6} style={{ flex: "1 1 0", minWidth: 0 }}>
          {name}
          {value}
        </HStack>
      )}
      {end}
    </HStack>
  );
}

/** What is known, or in quieter words that it is not. */
export function ProfileValue({ value, empty }: { value: string | null; empty: string }): JSX.Element {
  return (
    <Text
      weight={value === null ? "normal" : "semibold"}
      color={value === null ? "secondary" : "primary"}
      style={{ fontSize: "1rem", overflowWrap: "anywhere" }}
    >
      {value ?? empty}
    </Text>
  );
}

/** Says that a form was saved. */
export function SavedNote({ children }: { children: string }): JSX.Element {
  return (
    <Text role="status" style={{ color: "var(--color-text-success)" }}>
      {children}
    </Text>
  );
}
