import {
  Box,
  Button,
  CloseButton,
  Container,
  Drawer,
  Grid,
  Heading,
  Link,
  Portal,
  Text,
  Textarea,
  VStack,
} from "@chakra-ui/react";
import { GetServerSideProps } from "next";
import NextLink from "next/link";
import { useState } from "react";
import { FiCalendar, FiMessageSquare, FiMonitor } from "react-icons/fi";

import { getMessages } from "../../messages/getMessages";
import { appAuthRedirect } from "../../server/nextMiddleware/appAuthRedirect";
import { trpc } from "../../utils/trpc";

const AppPage = () => {
  const sendFeedbackMutation = trpc.discord.sendFeedback.useMutation();
  const [isFeedbackDrawerOpen, setIsFeedbackDrawerOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");

  const sendFeedback = async () => {
    await sendFeedbackMutation.mutateAsync({
      feedback: feedbackText,
    });
    setFeedbackText("");
    setIsFeedbackDrawerOpen(false);
  };

  return (
    <Drawer.Root
      size="md"
      open={isFeedbackDrawerOpen}
      placement="end"
      onOpenChange={(details) => {
        setIsFeedbackDrawerOpen(details.open);
      }}
    >
      <Container maxW="container.xl" paddingX={{ base: 2, md: 4 }}>
        <VStack align="stretch" gap={8}>
          <Box
            background="#17469E"
            color="white"
            borderRadius="2xl"
            padding={{ base: 6, md: 10 }}
            boxShadow="md"
          >
            <Text
              fontSize="sm"
              fontWeight="semibold"
              color="#DBEAFE"
              marginBottom={2}
              letterSpacing="wide"
            >
              LESTER B. PEARSON HIGH SCHOOL
            </Text>

            <Heading
              as="h1"
              fontSize={{ base: "2xl", md: "4xl" }}
              marginBottom={3}
            >
              Welcome to The Learning Centre
            </Heading>

            <Text
              fontSize={{ base: "sm", md: "md" }}
              color="#E5EDFF"
              maxW="650px"
              lineHeight="tall"
            >
              Your central hub for TLC reservations and Assistive Technology.
            </Text>
          </Box>

          <Box>
            <Heading as="h2" fontSize="xl" color="gray.800" marginBottom={2}>
              Quick Access
            </Heading>

            <Grid
              templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }}
              gap={5}
            >
              <Link
                asChild
                textDecoration="none"
                _hover={{ textDecoration: "none" }}
              >
                <NextLink href="/app/room-reservations">
                  <Box
                    background="white"
                    borderRadius="xl"
                    padding={6}
                    border="1px solid"
                    borderColor="gray.200"
                    boxShadow="sm"
                    transition="all 0.2s"
                    _hover={{
                      borderColor: "#3268BC",
                      boxShadow: "md",
                      transform: "translateY(-2px)",
                    }}
                    height="100%"
                  >
                    <Box
                      background="#E8F0FE"
                      color="#17469E"
                      borderRadius="lg"
                      width="48px"
                      height="48px"
                      display="flex"
                      alignItems="center"
                      justifyContent="center"
                      marginBottom={4}
                    >
                      <FiCalendar size={24} />
                    </Box>

                    <Heading
                      as="h3"
                      fontSize="lg"
                      color="gray.800"
                      marginBottom={2}
                    >
                      Room Reservations
                    </Heading>

                    <Text color="gray.600" fontSize="sm" lineHeight="tall">
                      Reserve spaces in the Learning Centre for students
                      requiring additional support.
                    </Text>

                    <Text
                      color="#17469E"
                      fontWeight="semibold"
                      fontSize="sm"
                      marginTop={5}
                    >
                      Go to Room Reservations →
                    </Text>
                  </Box>
                </NextLink>
              </Link>

              <Box
                background="white"
                borderRadius="xl"
                padding={6}
                border="1px solid"
                borderColor="gray.200"
                boxShadow="sm"
                height="100%"
              >
                <Box
                  background="#F1F3F5"
                  color="gray.600"
                  borderRadius="lg"
                  width="48px"
                  height="48px"
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                  marginBottom={4}
                >
                  <FiMonitor size={24} />
                </Box>

                <Heading
                  as="h3"
                  fontSize="lg"
                  color="gray.800"
                  marginBottom={2}
                >
                  Laptop Reservations
                </Heading>

                <Text color="gray.600" fontSize="sm" lineHeight="tall">
                  A future space to reserve school laptops for classroom use.
                </Text>

                <Text
                  color="gray.500"
                  fontWeight="semibold"
                  fontSize="sm"
                  marginTop={5}
                >
                  Coming Soon
                </Text>
              </Box>
            </Grid>
          </Box>

          <Box
            background="white"
            borderRadius="xl"
            padding={{ base: 5, md: 6 }}
            border="1px solid"
            borderColor="gray.200"
            display="flex"
            flexDirection={{ base: "column", md: "row" }}
            alignItems={{ base: "flex-start", md: "center" }}
            justifyContent="space-between"
            gap={4}
          >
            <Box>
              <Heading as="h2" fontSize="md" color="gray.800" marginBottom={1}>
                Help us improve
              </Heading>
              <Text color="gray.600" fontSize="sm">
                Have a suggestion or noticed something we could do better? We
                would love to hear from you.
              </Text>
            </Box>

            <Button
              colorPalette="blue"
              background="#17469E"
              _hover={{ background: "#2459AA" }}
              onClick={() => setIsFeedbackDrawerOpen(true)}
              flexShrink={0}
            >
              <FiMessageSquare />
              Send Feedback
            </Button>
          </Box>
        </VStack>
      </Container>

      <Portal>
        <Drawer.Backdrop />
        <Drawer.Positioner>
          <Drawer.Content>
            <Drawer.Header>
              <Drawer.Title>Send Feedback</Drawer.Title>
            </Drawer.Header>

            <Drawer.Body>
              <Text color="gray.600" fontSize="sm" marginBottom={3}>
                Share a suggestion, report an issue, or let us know how we can
                improve The Learning Centre.
              </Text>

              <Textarea
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                rows={10}
                placeholder="Type your feedback here..."
              />
            </Drawer.Body>

            <Drawer.Footer>
              <Button
                variant="outline"
                onClick={() => setIsFeedbackDrawerOpen(false)}
              >
                Cancel
              </Button>

              <Button
                colorPalette="blue"
                background="#17469E"
                _hover={{ background: "#2459AA" }}
                disabled={!feedbackText.trim()}
                loading={sendFeedbackMutation.isLoading}
                onClick={sendFeedback}
              >
                Send Feedback
              </Button>
            </Drawer.Footer>

            <Drawer.CloseTrigger asChild>
              <CloseButton size="sm" />
            </Drawer.CloseTrigger>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
};

export const getServerSideProps: GetServerSideProps = async (context) => {
  const { redirect, session } = await appAuthRedirect({
    context,
  });

  if (redirect) return { redirect };

  const messages = await getMessages(context);

  return {
    props: {
      session,
      messages,
    },
  };
};

export default AppPage;
