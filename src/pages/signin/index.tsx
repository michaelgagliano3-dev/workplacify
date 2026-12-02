import {
  Box,
  Button,
  Image as ChakraImage,
  Container,
  Heading,
  Stack,
  Text,
} from "@chakra-ui/react";
import { GetServerSideProps } from "next";
import { signIn } from "next-auth/react";
import { NextSeo } from "next-seo";

import { getMessages } from "../../messages/getMessages";

const SigninPage = () => {
  return (
    <>
      <NextSeo noindex title="Staff Sign In | The Learning Centre" />

      <Box minH="100vh" bg="gray.50">
        <Container maxW="lg">
          <Stack
            minH="100vh"
            justify="center"
            align="center"
            gap={6}
            textAlign="center"
            py={12}
          >
            <Box>
              <ChakraImage
                src="/lbp-logo.svg"
                alt="Lester B. Pearson High School"
                maxW="200px"
                width="100%"
                objectFit="contain"
                mx="auto"
                mb={4}
              />

              <Heading color="#17469E" fontSize="3xl">
                The Learning Centre
              </Heading>
              <Text color="gray.600" mt={2}>
                Lester B. Pearson High School
              </Text>
            </Box>

            <Box
              bg="white"
              borderWidth="1px"
              borderColor="gray.200"
              borderRadius="xl"
              boxShadow="sm"
              p={{ base: 6, md: 10 }}
              width="100%"
            >
              <Stack gap={5}>
                <Heading fontSize="xl" color="gray.800">
                  Staff Sign In
                </Heading>

                <Text color="gray.600" fontSize="sm">
                  Sign in using your EMSB Google Workspace account to access The
                  Learning Centre.
                </Text>

                <Button
                  bg="#17469E"
                  color="white"
                  size="lg"
                  width="100%"
                  onClick={() => signIn("google", { callbackUrl: "/app" })}
                  _hover={{ bg: "#123A83" }}
                >
                  Sign in with Google
                </Button>

                <Text color="gray.500" fontSize="xs">
                  Authorized EMSB staff only
                </Text>
              </Stack>
            </Box>
          </Stack>
        </Container>
      </Box>
    </>
  );
};

export const getServerSideProps: GetServerSideProps = async (context) => {
  const messages = await getMessages(context);

  return {
    props: {
      messages,
    },
  };
};

export default SigninPage;
