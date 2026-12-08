import { Box, Button, Container, Input, Text, VStack } from "@chakra-ui/react";
import { WorkplacifyPreference } from "@prisma/client";
import { GetServerSideProps } from "next";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { useDebounce } from "react-use";

import { toaster } from "../../../components/ui/toaster";
import { getMessages } from "../../../messages/getMessages";
import { appAuthRedirect } from "../../../server/nextMiddleware/appAuthRedirect";
import { trpc } from "../../../utils/trpc";

const SetupPage = () => {
  const router = useRouter();
  const [isCreated, setIsCreated] = useState<boolean>(false);
  const [initialLoadComplete, isInitialLoadComplete] = useState<boolean>(false);
  const [inviteCode, setInviteCode] = useState<string>("");
  const onboardingSelection = trpc.onboardingSelection.get.useQuery();
  const updateOnboardingSelectionMutation =
    trpc.onboardingSelection.update.useMutation();
  const createOnboardingSelectionMutation =
    trpc.onboardingSelection.add.useMutation();
  const submitOnboardingSelectionMutation =
    trpc.onboardingSelection.submit.useMutation();

  const [selectedOptions, setSelectedOptions] = useState<
    WorkplacifyPreference[]
  >([]);

  useDebounce(
    () => {
      if (onboardingSelection.data?.submitted) return;
      if (!onboardingSelection.isFetched) return;
      updateOnboardingSelection({
        submitted: false,
        workplacifyPreferences: selectedOptions,
        inviteCode: inviteCode,
      });
    },
    100,
    [inviteCode],
  );

  const [step, setStep] = useState(1);

  useEffect(() => {
    const createOnboardingSelectionAction = async () => {
      // Create onboarding selection with default state
      await createOnboardingSelectionMutation.mutateAsync({
        workplacifyPreferences: [],
        temporaryInviteCode: undefined,
      });
      setIsCreated(true);
      onboardingSelection.refetch();
    };

    if (onboardingSelection.isLoading) return;
    if (!onboardingSelection.isFetched) return;
    if (createOnboardingSelectionMutation.isLoading) return;
    if (onboardingSelection.data) return;
    if (isCreated) return;
    createOnboardingSelectionAction();
  }, [
    createOnboardingSelectionMutation,
    onboardingSelection.data,
    onboardingSelection.isFetched,
    onboardingSelection,
    isCreated,
    setIsCreated,
  ]);

  type UpdateOnboardingSelectionProps = {
    inviteCode?: string;
    submitted?: boolean;
    workplacifyPreferences: WorkplacifyPreference[];
  };
  const updateOnboardingSelection = async (
    props: UpdateOnboardingSelectionProps,
  ) => {
    try {
      await updateOnboardingSelectionMutation.mutateAsync({
        submitted: props.submitted || false,
        workplacifyPreferences: props.workplacifyPreferences,
        temporaryInviteCode: props.inviteCode,
      });
    } catch (error) {}
  };

  const submitForm = async () => {
    try {
      // Save the latest invitation code and selected options first.
      await updateOnboardingSelectionMutation.mutateAsync({
        submitted: false,
        workplacifyPreferences: selectedOptions,
        temporaryInviteCode: inviteCode,
      });

      // Only submit after the save succeeds.
      await submitOnboardingSelectionMutation.mutateAsync();

      router.push("/app");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "";

      let description = "Please try again.";

      if (errorMessage.includes("Organization not found")) {
        description =
          "That invitation code isn't valid. Please check it and try again.";
      } else if (errorMessage.includes("Temporary invite code missing")) {
        description =
          "Please enter the invitation code from your administrator.";
      } else if (errorMessage.includes("User already in organization")) {
        description = "You're already a member of this organization.";
      } else if (
        errorMessage.includes("You must join an existing organization")
      ) {
        description =
          "Please select Join Organization and enter your invitation code.";
      }

      toaster.create({
        title: "Error",
        description,
        type: "error",
        duration: 9000,
        closable: true,
      });
    }
  };
  useEffect(() => {
    if (!onboardingSelection.isFetched) return;
    if (!onboardingSelection.data) return;
    if (initialLoadComplete) return;
    setSelectedOptions(onboardingSelection.data.workplacifyPreferences);
    setInviteCode(onboardingSelection.data.temporaryInviteCode || "");

    isInitialLoadComplete(true);
    if (onboardingSelection.data.submitted) {
      setStep(2);
    }
  }, [
    initialLoadComplete,
    onboardingSelection.isFetched,
    onboardingSelection.data,
    setStep,
  ]);

  return (
    <Container
      maxW={"container.lg"}
      flex={1}
      display={"flex"}
      flexDirection={"column"}
    >
      {step === 1 && (
        <Box
          paddingTop={12}
          flex={1}
          display={"flex"}
          flexDirection={"column"}
          justifyContent={"center"}
        >
          <VStack gap={2}>
            <Text textAlign="center" fontSize="2xl" fontWeight={700}>
              Welcome to The Learning Centre
            </Text>
            <Text textAlign="center" fontSize="md" color="gray.600">
              Lester B. Pearson High School
            </Text>
          </VStack>

          <Box
            marginTop={6}
            padding={4}
            borderRadius="md"
            borderWidth="2px"
            borderColor={
              selectedOptions.includes(WorkplacifyPreference.JOIN_ORGANIZATION)
                ? "#A6192E"
                : "gray.300"
            }
            backgroundColor={
              selectedOptions.includes(WorkplacifyPreference.JOIN_ORGANIZATION)
                ? "#FFF5F6"
                : "white"
            }
            cursor="pointer"
            onClick={() => {
              const isSelected = selectedOptions.includes(
                WorkplacifyPreference.JOIN_ORGANIZATION,
              );

              setSelectedOptions(
                isSelected ? [] : [WorkplacifyPreference.JOIN_ORGANIZATION],
              );
            }}
          >
            <Text textAlign="center" fontWeight={700} color="gray.800">
              Join Organization
            </Text>
            <Text textAlign="center" fontSize="sm" color="gray.600">
              Have an invitation code? Select this option to join your school.
            </Text>
          </Box>

          {selectedOptions.includes(
            WorkplacifyPreference.JOIN_ORGANIZATION,
          ) && (
            <Box paddingTop={6}>
              <Input
                value={inviteCode}
                placeholder="Enter the invitation code to connect to your school."
                type="text"
                onChange={(e) => {
                  setInviteCode(e.target.value);
                }}
              />
            </Box>
          )}

          <Button
            marginTop={4}
            width="100%"
            backgroundColor="#A6192E"
            color="white"
            onClick={() => {
              submitForm();
            }}
            disabled={
              !selectedOptions.includes(
                WorkplacifyPreference.JOIN_ORGANIZATION,
              ) || !inviteCode.trim()
            }
            _hover={{ backgroundColor: "#861526" }}
          >
            Join
          </Button>
        </Box>
      )}
    </Container>
  );
};

export const getServerSideProps: GetServerSideProps = async (context) => {
  context.req.url = "/app/setup";
  const { redirect, session } = await appAuthRedirect({
    context,
    shouldRedirectToSetup: false,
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

export default SetupPage;
