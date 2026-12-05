import { VStack } from "@chakra-ui/react";
import { useRouter } from "next/router";
import { FiHome } from "react-icons/fi";
import { GiSoccerBall } from "react-icons/gi";
import { PiDoorOpen, PiLaptop } from "react-icons/pi";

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
        icon={PiDoorOpen}
        href="/app/room-reservations"
        isActive={router.pathname === "/app/room-reservations"}
      />

      <MenuItem
        title="Laptop Reservations"
        icon={PiLaptop}
        href="/app/laptop-reservations"
        isActive={router.pathname === "/app/laptop-reservations"}
      />

      <MenuItem
        title="Gym Reservations"
        icon={GiSoccerBall}
        href="/app/gym-reservations"
        isActive={router.pathname === "/app/gym-reservations"}
      />
    </VStack>
  );
};
