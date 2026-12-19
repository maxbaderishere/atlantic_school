// Fallback / environment diagnostic page: shows cross-origin isolation status needed by the Python worker.
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Heading, Text } from "@astryxdesign/core/Text";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import type { JSX } from "react";

import { SchoolMark } from "../../components/SchoolLogo.tsx";
import { useText } from "../../shared/i18n.tsx";

export interface StatusPageProps {
  /** Whether the page is cross-origin isolated; the browser's own flag by default. */
  isolated?: boolean;
}

export function StatusPage({ isolated = globalThis.crossOriginIsolated }: StatusPageProps): JSX.Element {
  const text = useText();
  return (
    <Center role="main" axis="both" padding={6} style={{ minHeight: "100%" }}>
      <Card padding={6} maxWidth={480} width="100%" elevation="low">
        <VStack gap={4}>
          <VStack gap={1}>
            <HStack align="center" gap={2}>
              <SchoolMark width="1.8rem" />
              <Heading level={2} accessibilityLevel={1}>
                Atlantic School
              </Heading>
            </HStack>
            <Text color="secondary">{text.statusTitle}</Text>
          </VStack>
          <HStack gap={2} align="center">
            <StatusDot
              variant={isolated ? "success" : "warning"}
              label={isolated ? "crossOriginIsolated: да" : "crossOriginIsolated: нет"}
            />
            <Text data-testid="isolation">
              crossOriginIsolated: <Text weight="bold">{isolated ? "да" : "нет"}</Text>
            </Text>
          </HStack>
          <HStack justify="start">
            <Button
              label={text.statusBackHome}
              href="/"
              variant="secondary"
              size="sm"
              icon={<Icon icon={ArrowLeftIcon} size="xsm" />}
            />
          </HStack>
        </VStack>
      </Card>
    </Center>
  );
}
