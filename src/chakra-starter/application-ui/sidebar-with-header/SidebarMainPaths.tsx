import { VStack } from "@chakra-ui/react";
import { useRouter } from "next/router";
import { FiHome } from "react-icons/fi";
import { GrSchedules } from "react-icons/gr";

import { MenuItem } from "./MenuItem";

export const SidebarMainPaths = () => {
  const router = useRouter();

  return (
    <VStack gap={2} marginTop={2} align="stretch">
      <MenuItem
        title="Home"
        icon={FiHome}
        href="/app"
        isActive={router.pathname === "/app"}
      />

      <MenuItem
        title="Room Reservations"
        icon={GrSchedules}
        href="/app/room-reservations"
        isActive={router.pathname === "/app/room-reservations"}
      />

      {/* Future navigation: Laptop Reservations */}
    </VStack>
  );
};
