import { Box, Drawer, Portal, Text, VStack } from "@chakra-ui/react";

import { SidebarMainPaths } from "./SidebarMainPaths";
import { UserMenu } from "./UserMenu";

interface Props {
  onClose: () => void;
  isOpen: boolean;
  variant: "drawer" | "sidebar";
  isUserSetup: boolean;
  isUserAdmin: boolean;
}

type SidebarContentProps = {
  onClick: () => void;
  isUserSetup: boolean;
  isUserAdmin: boolean;
};

const SidebarContent = (props: SidebarContentProps) => {
  const { isUserSetup, isUserAdmin } = props;

  return (
    <Box
      display="flex"
      height="100%"
      flexDirection="column"
      justifyContent="space-between"
      background="#17469E"
      color="white"
      borderRadius="xl"
      padding={3}
    >
      {isUserSetup ? (
        <>
          <VStack align="stretch" gap={8} width="100%">
            <Box paddingX={3} paddingY={4}>
              <Text fontSize="xl" fontWeight="bold" letterSpacing="tight">
                The Learning Centre
              </Text>
              <Text fontSize="xs" color="blue.100" marginTop={1}>
                Lester B. Pearson High School
              </Text>
            </Box>

            <Box width="100%" onClick={props.onClick}>
              <SidebarMainPaths />
            </Box>
          </VStack>

          <UserMenu isUserAdmin={isUserAdmin} />
        </>
      ) : null}
    </Box>
  );
};

export const Sidebar = ({
  isOpen,
  variant,
  onClose,
  isUserAdmin,
  isUserSetup,
}: Props) => {
  return variant === "sidebar" ? (
    <Box
      position="fixed"
      left={0}
      padding={3}
      width="300px"
      top={0}
      height="100%"
      background="#17469E"
    >
      <SidebarContent
        isUserAdmin={isUserAdmin}
        isUserSetup={isUserSetup}
        onClick={onClose}
      />
    </Box>
  ) : (
    <Drawer.Root
      open={isOpen}
      placement="start"
      onOpenChange={(details) => {
        if (!details.open) {
          onClose();
        }
      }}
    >
      <Portal>
        <Drawer.Backdrop />
        <Drawer.Positioner>
          <Drawer.Content background="#17469E" color="white">
            <Drawer.Body padding={3}>
              <SidebarContent
                isUserAdmin={isUserAdmin}
                isUserSetup={isUserSetup}
                onClick={onClose}
              />
            </Drawer.Body>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
};
