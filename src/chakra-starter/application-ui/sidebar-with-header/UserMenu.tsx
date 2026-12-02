import { Box, Link, VStack } from "@chakra-ui/react";
import { signOut } from "next-auth/react";
import { useTranslations } from "next-intl";
import NextLink from "next/link";
import { FiLogOut, FiSettings, FiUsers } from "react-icons/fi";

import { MenuItem } from "./MenuItem";
import { MenuItemPopover } from "./MenuItemPopover";
import { useMenuStore } from "./menuStore";

const AccountSubMenu = () => {
  const { setIsAccountMenuOpen } = useMenuStore();
  const t = useTranslations("AppMenu");

  const onLogoutClick = async () => {
    signOut({
      callbackUrl: "/",
    });
  };

  return (
    <VStack width="100%" gap={2}>
      <Link
        asChild
        width="100%"
        textDecoration="none"
        _hover={{ textDecoration: "none" }}
        onClick={() => {
          setIsAccountMenuOpen(false);
        }}
      >
        <NextLink href="/app/account/settings">
          <MenuItem title={t("labelSettings")} icon={FiSettings} isSubmenu />
        </NextLink>
      </Link>

      <MenuItem
        title={t("labelLogout")}
        icon={FiLogOut}
        onClick={onLogoutClick}
        isSubmenu
      />
    </VStack>
  );
};

type Props = {
  isUserAdmin: boolean;
};

export const UserMenu = ({ isUserAdmin }: Props) => {
  const t = useTranslations("AppMenu");
  const { isAccountMenuOpen, setIsAccountMenuOpen } = useMenuStore();

  return (
    <Box width="100%">
      <VStack gap={2} marginTop={2}>
        {isUserAdmin ? (
          <Link
            asChild
            width="100%"
            textDecoration="none"
            _hover={{ textDecoration: "none" }}
          >
            <NextLink href="/app/organization-settings">
              <MenuItem title={t("labelOrganizationSettings")} icon={FiUsers} />
            </NextLink>
          </Link>
        ) : null}

        <MenuItemPopover
          title={t("labelAccount")}
          icon={FiSettings}
          submenu={<AccountSubMenu />}
          controlled={{
            isOpen: isAccountMenuOpen,
            setIsOpen: setIsAccountMenuOpen,
          }}
        />
      </VStack>
    </Box>
  );
};
