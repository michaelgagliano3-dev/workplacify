import {
  Box,
  Button,
  Container,
  Heading,
  Image,
  Stack,
  Text,
} from "@chakra-ui/react";
import { GetStaticProps } from "next";
import { NextSeo } from "next-seo";
import NextLink from "next/link";

import { getMessages } from "../messages/getMessages";

const IndexPage = () => {
  const url = `${process.env.NEXT_PUBLIC_BASE_URL}`;

  return (
    <>
      <NextSeo
        title="The Learning Centre | Lester B. Pearson High School"
        description="The Learning Centre resource-room reservation platform for Lester B. Pearson High School staff."
        canonical={`${url}/`}
        openGraph={{
          url,
          type: "website",
          title: "The Learning Centre | Lester B. Pearson High School",
          description:
            "The resource-room reservation platform for Lester B. Pearson High School staff.",
          siteName: "The Learning Centre",
        }}
      />

      <Box minH="100vh" bg="gray.50">
        <Box bg="#17469E" color="white" py={5}>
          <Container maxW="7xl">
            <Heading fontSize="xl" fontWeight="bold">
              The Learning Centre
            </Heading>
            <Text fontSize="sm" color="blue.100">
              Lester B. Pearson High School
            </Text>
          </Container>
        </Box>

        <Container maxW="7xl">
          <Stack
            minH={{ base: "70vh", md: "75vh" }}
            align="center"
            justify="center"
            textAlign="center"
            gap={6}
            py={16}
          >
            <Text
              color="#17469E"
              fontWeight="semibold"
              fontSize="sm"
              letterSpacing="wider"
              textTransform="uppercase"
            >
              Lester B. Pearson High School
            </Text>

            <Image
              src="/lbp-logo.svg"
              alt="Lester B. Pearson High School"
              maxW="260px"
              width="100%"
              objectFit="contain"
              mb={6}
            />

            <Heading
              color="gray.800"
              fontSize={{ base: "4xl", md: "6xl" }}
              lineHeight="1.1"
              maxW="850px"
            >
              Welcome to The Learning Centre
            </Heading>

            <Text
              color="gray.600"
              fontSize={{ base: "md", md: "xl" }}
              maxW="650px"
            >
              Your central place to manage and coordinate The Learning Centre
              reservations at Lester B. Pearson High School.
            </Text>

            <NextLink href="/api/auth/signin?callbackUrl=/app">
              <Button
                bg="#17469E"
                color="white"
                size="lg"
                px={10}
                mt={4}
                _hover={{ bg: "#123A83" }}
              >
                Staff Sign In
              </Button>
            </NextLink>

            <Text color="gray.500" fontSize="sm">
              Authorized EMSB staff only
            </Text>
          </Stack>
        </Container>

        <Box borderTopWidth="1px" borderColor="gray.200" py={5}>
          <Container maxW="7xl">
            <Text textAlign="center" fontSize="sm" color="gray.500">
              The Learning Centre · Lester B. Pearson High School
            </Text>
          </Container>
        </Box>
      </Box>
    </>
  );
};

export const getStaticProps: GetStaticProps = async (context) => {
  const messages = await getMessages(context);

  return {
    props: {
      messages,
    },
  };
};

export default IndexPage;
