import { Box } from "@chakra-ui/react";

type MenuItemWrapperProps = {
  isActive?: boolean;
  onClick?: () => void;
  color: React.ComponentProps<typeof Box>["color"];
  children: React.ReactNode;
};

export const MenuItemWrapper = (props: MenuItemWrapperProps) => {
  return (
    <Box
      width="100%"
      paddingX={3}
      display="flex"
      alignItems="center"
      paddingY={3}
      borderRadius="lg"
      justifyContent="space-between"
      background={props.isActive ? "#3268BC" : "transparent"}
      _hover={{
        background: props.isActive ? "#3268BC" : "#2459AA",
      }}
      transition="background 0.2s ease"
      cursor="pointer"
      color={props.color}
      onClick={props.onClick}
    >
      {props.children}
    </Box>
  );
};
