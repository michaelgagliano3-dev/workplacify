import { Box, IconButton, Link, useBreakpointValue } from "@chakra-ui/react";
import { UserRole } from "@prisma/client";
import { useRouter } from "next/router";
import { FiMenu } from "react-icons/fi";

import { trpc } from "../../../utils/trpc";
import { Sidebar } from "./Sidebar";
import { useMenuStore } from "./menuStore";

type Variant = {
  navigation: "drawer" | "sidebar";
  navigationButton: boolean;
};

const smVariant: Variant = { navigation: "drawer", navigationButton: true };
const mdVariant: Variant = { navigation: "sidebar", navigationButton: false };

type SideNavigationProps = {
  children: React.ReactNode;
};

export const SidebarBrandWithHeader = (props: SideNavigationProps) => {
  const isSidebarOpen = useMenuStore((state) => state.isSidebarOpen);
  const setIsSidebarOpen = useMenuStore((state) => state.setIsSidebarOpen);
  const variants = useBreakpointValue({ base: smVariant, md: mdVariant });

  const userQuery = trpc.user.get.useQuery();
  const isUserAdmin = userQuery.data?.userRole === UserRole.ADMIN;
  const router = useRouter();
  const isLaptopReservationsPage =
    router.pathname === "/app/laptop-reservations";

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const closeSidebar = () => {
    setIsSidebarOpen(false);
  };

  if (!variants) return null;

  return (
    <>
      <Sidebar
        variant={variants.navigation}
        isOpen={isSidebarOpen}
        onClose={closeSidebar}
        isUserAdmin={isUserAdmin}
        isUserSetup={true}
      />

      <Box
        marginLeft={(!variants.navigationButton && 300) || 0}
        flex={1}
        minHeight="100vh"
        background={isLaptopReservationsPage ? "#FAF5F3" : "#F4F6FA"}
      >
        {variants.navigationButton && (
          <Box
            display="flex"
            alignItems="center"
            gap={2}
            paddingX={3}
            paddingY={2}
            background="white"
            borderBottom="1px solid"
            borderColor="gray.200"
          >
            <IconButton
              aria-label="Toggle sidebar"
              colorPalette="blue"
              variant="ghost"
              onClick={toggleSidebar}
            >
              <FiMenu />
            </IconButton>

            <Link
              color="blue.800"
              fontWeight="semibold"
              textDecoration="none"
              _hover={{ textDecoration: "none" }}
              onClick={toggleSidebar}
            >
              Menu
            </Link>
          </Box>
        )}

        <Box
          paddingX={{ base: 3, md: 5, lg: 6 }}
          paddingY={{ base: 4, md: 6 }}
          display="flex"
          minHeight={variants.navigationButton ? "calc(100vh - 57px)" : "100vh"}
          flexDirection="column"
        >
          {props.children}
        </Box>
      </Box>
    </>
  );
};
