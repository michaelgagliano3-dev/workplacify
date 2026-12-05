import { Box } from "@chakra-ui/react";
import Head from "next/head";
import { useRouter } from "next/router";

import { Footer } from "../chakra-starter/marketing-ui/footer";
import { NavbarWithDrawer } from "../chakra-starter/marketing-ui/navbar-with-drawer";

type BaseLayoutProps = {
  children: React.ReactNode;
};

export const BaseLayout = (props: BaseLayoutProps) => {
  const router = useRouter();
  const isHomePage = router.pathname === "/" || router.pathname === "/signin";
  const isLaptopReservationsPage =
    router.pathname === "/app/laptop-reservations";

  return (
    <>
      <Head>
        <title>The Learning Centre</title>
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/apple-touch-icon.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="32x32"
          href="/favicon-32x32.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="16x16"
          href="/favicon-16x16.png"
        />
        <link rel="manifest" href="/site.webmanifest" />
        <meta name="msapplication-TileColor" content="#da532c" />
        <meta name="theme-color" content="#ffffff" />
      </Head>

      <Box
        as="main"
        display="flex"
        minHeight="100vh"
        flexDirection="column"
        background={isLaptopReservationsPage ? "#FAF5F3" : "transparent"}
      >
        {!isHomePage && <NavbarWithDrawer />}

        <Box
          flex="1"
          background={isLaptopReservationsPage ? "#FAF5F3" : "transparent"}
          paddingTop={isHomePage ? 0 : "60px"}
          paddingBottom={isHomePage ? 0 : { base: 16, md: 36 }}
          as="main"
        >
          {props.children}
        </Box>

        {!isHomePage && <Footer />}
      </Box>
    </>
  );
};
