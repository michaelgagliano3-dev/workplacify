import {
  Box,
  Button,
  Container,
  Grid,
  HStack,
  Heading,
  Input,
  Text,
  Textarea,
  VStack,
} from "@chakra-ui/react";
import { GetServerSideProps } from "next";
import { useEffect, useState } from "react";
import { DayPicker } from "react-day-picker";

import { getMessages } from "../../messages/getMessages";
import { appAuthRedirect } from "../../server/nextMiddleware/appAuthRedirect";
import { trpc } from "../../utils/trpc";

const LaptopReservationsPage = () => {
  const [day, setDay] = useState(new Date());
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [period, setPeriod] = useState<"P1" | "P2" | "P3" | "LUNCH" | "P4">(
    "P1",
  );
  const [inventoryPeriod, setInventoryPeriod] = useState<
    "P1" | "P2" | "P3" | "LUNCH" | "P4"
  >("P1");
  const [editingReservationId, setEditingReservationId] = useState<
    string | null
  >(null);

  const [editPeriod, setEditPeriod] = useState<
    "P1" | "P2" | "P3" | "LUNCH" | "P4"
  >("P1");

  const [editQuantity, setEditQuantity] = useState("1");
  const [confirmCancelReservationId, setConfirmCancelReservationId] = useState<
    string | null
  >(null);

  const [inventoryPeriodManual, setInventoryPeriodManual] = useState(false);
  const [roomNumber, setRoomNumber] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [inventoryQuantity, setInventoryQuantity] = useState("10");
  const [showRetireConfirmation, setShowRetireConfirmation] = useState(false);
  const [manageInventoryOpen, setManageInventoryOpen] = useState(false);
  const [selectedLaptop, setSelectedLaptop] = useState<{
    id: string;
    assetNumber: number;
  } | null>(null);

  const [studentName, setStudentName] = useState("");
  const [laptopAction, setLaptopAction] = useState<"ASSIGN" | "PROBLEM" | null>(
    null,
  );
  const [problemDescription, setProblemDescription] = useState("");
  const [showReservationWarning, setShowReservationWarning] = useState(false);
  const [message, setMessage] = useState("");

  const dateKey = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;

  const calendarMonthKey = `${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, "0")}`;

  const utils = trpc.useUtils();

  const currentUserQuery = trpc.user.get.useQuery();
  useEffect(() => {
    const updateCurrentPeriod = () => {
      const now = new Date();
      const currentTime = now.getHours() * 60 + now.getMinutes();

      let currentPeriod: "P1" | "P2" | "P3" | "LUNCH" | "P4" | null = null;

      if (currentTime >= 495 && currentTime < 575) {
        currentPeriod = "P1";
      } else if (currentTime >= 592 && currentTime < 667) {
        currentPeriod = "P2";
      } else if (currentTime >= 672 && currentTime < 747) {
        currentPeriod = "P3";
      } else if (currentTime >= 747 && currentTime < 805) {
        currentPeriod = "LUNCH";
      } else if (currentTime >= 805 && currentTime < 880) {
        currentPeriod = "P4";
      }
      if (currentPeriod && !inventoryPeriodManual) {
        setInventoryPeriod(currentPeriod);
      }
    };

    updateCurrentPeriod();

    const interval = setInterval(updateCurrentPeriod, 15000);

    return () => clearInterval(interval);
  }, [inventoryPeriodManual]);

  const openIssueReportsQuery =
    trpc.laptopReservation.getOpenIssueReports.useQuery(undefined, {
      enabled: currentUserQuery.data?.userRole === "ADMIN",
    });

  const inventoryForPeriodQuery =
    trpc.laptopReservation.getInventoryForPeriod.useQuery({
      day: new Date().toLocaleDateString("en-CA"),
      period: inventoryPeriod,
    });

  const availabilityQuery = trpc.laptopReservation.getAvailability.useQuery({
    day: dateKey,
    period,
  });

  const inventoryReservationsQuery =
    trpc.laptopReservation.getReservationsForDay.useQuery({
      day: new Date().toLocaleDateString("en-CA"),
    });

  const myReservationsQuery =
    trpc.laptopReservation.getReservationsForDay.useQuery({
      day: dateKey,
    });

  const myReservations = (myReservationsQuery.data ?? []).filter(
    (reservation) => reservation.teacher.id === currentUserQuery.data?.id,
  );

  const myPeriodReservation = inventoryReservationsQuery.data?.find(
    (reservation) =>
      reservation.period === inventoryPeriod &&
      reservation.teacher.id === currentUserQuery.data?.id,
  );

  const laptopsLeftToAssign = myPeriodReservation
    ? Math.max(
        0,
        myPeriodReservation.quantity - myPeriodReservation.assignments.length,
      )
    : null;

  const reservationDatesQuery =
    trpc.laptopReservation.getReservationDatesForMonth.useQuery({
      month: calendarMonthKey,
    });

  const createReservation =
    trpc.laptopReservation.createReservation.useMutation({
      onSuccess: async () => {
        setMessage("Your laptop reservation has been saved.");
        setQuantity("1");

        await Promise.all([
          utils.laptopReservation.getAvailability.invalidate(),
          utils.laptopReservation.getReservationsForDay.invalidate(),
          utils.laptopReservation.getReservationDatesForMonth.invalidate(),
        ]);
      },
      onError: (error) => {
        setMessage(error.message);
      },
    });

  const updateReservation =
    trpc.laptopReservation.updateReservation.useMutation({
      onSuccess: async () => {
        setMessage("Your reservation has been updated.");

        await Promise.all([
          utils.laptopReservation.getAvailability.invalidate(),
          utils.laptopReservation.getReservationsForDay.invalidate(),
          utils.laptopReservation.getReservationDatesForMonth.invalidate(),
        ]);
      },
      onError: (error) => {
        setMessage(error.message);
      },
    });

  const addInventory = trpc.laptopReservation.addInventory.useMutation({
    onSuccess: async (result) => {
      setMessage(
        `Added ${result.added} laptops: ${result.assetNumbers.map((number) => `#${number}`).join(", ")}.`,
      );

      await Promise.all([
        utils.laptopReservation.getInventory.invalidate(),
        utils.laptopReservation.getAvailability.invalidate(),
      ]);
    },
    onError: (error) => {
      setMessage(error.message);
    },
  });

  const cancelReservation =
    trpc.laptopReservation.cancelReservation.useMutation({
      onSuccess: async () => {
        setMessage("Your reservation has been cancelled.");

        await Promise.all([
          utils.laptopReservation.getAvailability.invalidate(),
          utils.laptopReservation.getReservationsForDay.invalidate(),
          utils.laptopReservation.getReservationDatesForMonth.invalidate(),
        ]);
      },
      onError: (error) => {
        setMessage(error.message);
      },
    });

  const updateAssetStatus =
    trpc.laptopReservation.updateAssetStatus.useMutation({
      onSuccess: async () => {
        setMessage("Laptop status updated successfully.");
        setSelectedLaptop(null);
        setShowRetireConfirmation(false);

        await Promise.all([
          utils.laptopReservation.getInventory.invalidate(),
          utils.laptopReservation.getInventoryForPeriod.invalidate(),
          utils.laptopReservation.getAvailability.invalidate(),
          utils.laptopReservation.getOpenIssueReports.invalidate(),
        ]);
      },
      onError: (error) => {
        setMessage(error.message);
      },
    });

  const assignLaptop = trpc.laptopReservation.assignLaptop.useMutation({
    onSuccess: async () => {
      setMessage(
        `Laptop #${selectedLaptop?.assetNumber} assigned to ${studentName}.`,
      );
      setSelectedLaptop(null);
      setStudentName("");

      await Promise.all([
        utils.laptopReservation.getInventoryForPeriod.invalidate(),
        inventoryReservationsQuery.refetch(),
      ]);
    },
    onError: (error) => {
      console.error("Laptop assignment failed:", error);
      setMessage(`Assignment failed: ${error.message}`);
    },
  });

  const returnLaptop = trpc.laptopReservation.returnLaptop.useMutation({
    onSuccess: async () => {
      setMessage(`Laptop #${selectedLaptop?.assetNumber} is now available.`);
      setSelectedLaptop(null);

      await Promise.all([
        utils.laptopReservation.getInventoryForPeriod.invalidate(),
        utils.laptopReservation.getInventory.invalidate(),
        utils.laptopReservation.getAvailability.invalidate(),
        inventoryReservationsQuery.refetch(),
      ]);
    },
    onError: (error) => {
      setMessage(error.message);
    },
  });

  const reportLaptopIssue =
    trpc.laptopReservation.reportLaptopIssue.useMutation({
      onSuccess: async () => {
        setMessage(
          `Problem reported for laptop #${selectedLaptop?.assetNumber}.`,
        );
        setSelectedLaptop(null);
        setProblemDescription("");
        setLaptopAction(null);

        await Promise.all([
          utils.laptopReservation.getInventoryForPeriod.invalidate(),
          utils.laptopReservation.getInventory.invalidate(),
        ]);
      },
      onError: (error) => {
        setMessage(error.message);
      },
    });

  const formatDate = (date: Date) =>
    date.toLocaleDateString("en-CA", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });

  const reservedDateKeys = new Set(reservationDatesQuery.data ?? []);

  const handleReservation = () => {
    setMessage("");

    // Prevent a second reservation for the same date and period.
    if (myReservationsQuery.isLoading) {
      setMessage("Please wait while we check your existing reservations.");
      return;
    }

    if (myReservations.some((reservation) => reservation.period === period)) {
      setMessage(
        "You already have a reservation for this period. Please edit your existing reservation below.",
      );
      return;
    }

    const requestedQuantity = Number(quantity);

    if (!roomNumber.trim()) {
      setMessage("Please enter a room number.");
      return;
    }

    if (!Number.isInteger(requestedQuantity) || requestedQuantity < 1) {
      setMessage("Please enter a valid number of laptops.");
      return;
    }

    if (
      availabilityQuery.data &&
      requestedQuantity > availabilityQuery.data.available
    ) {
      setMessage(
        `Only ${availabilityQuery.data.available} laptops are currently available.`,
      );
      return;
    }

    createReservation.mutate({
      day: dateKey,
      period,
      roomNumber: roomNumber.trim(),
      quantity: requestedQuantity,
    });
  };

  return (
    <Box background="#FAF5F3" minH="100vh" width="100%">
      <Container maxW="container.2xl" paddingX={{ base: 2, lg: 4 }}>
        <VStack align="stretch" gap={6}>
          <Box
            background="#68152D"
            color="white"
            borderRadius="2xl"
            padding={{ base: 6, md: 8 }}
            boxShadow="md"
          >
            <Heading fontSize={{ base: "2xl", md: "3xl" }}>
              Laptop Reservations
            </Heading>
            <Text mt={2} fontSize={{ base: "sm", md: "md" }}>
              Reserve and manage laptops for your classes.
            </Text>
          </Box>

          <Grid
            templateColumns={{
              base: "1fr",
              lg: "repeat(2, minmax(0, 1fr))",
            }}
            gap={5}
            alignItems="stretch"
          >
            <Box
              borderWidth="1px"
              borderColor="gray.200"
              borderRadius="xl"
              padding={4}
              background="white"
            >
              <Heading fontSize="lg" fontWeight="bold" color="#68152D" mb={3}>
                Select a Date
              </Heading>

              <Box display="flex" justifyContent="center" width="100%">
                <DayPicker
                  mode="single"
                  month={calendarMonth}
                  onMonthChange={setCalendarMonth}
                  selected={day}
                  onSelect={(newDay) => {
                    if (newDay) {
                      setDay(newDay);
                      setMessage("");
                    }
                  }}
                  modifiers={{
                    hasReservation: (date) =>
                      reservedDateKeys.has(
                        `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
                      ),
                  }}
                  modifiersStyles={{
                    hasReservation: {
                      backgroundColor: "#FCE4EC",
                      color: "#A6193C",
                      borderRadius: "8px",
                    },
                    today: {
                      outline: "2px solid #A6193C",
                      outlineOffset: "-2px",
                      borderRadius: "8px",
                      color: "#A6193C",
                      fontWeight: "bold",
                    },
                    selected: {
                      backgroundColor: "#68152D",
                      color: "white",
                      borderRadius: "8px",
                    },
                  }}
                  classNames={{
                    day_button:
                      "outline-none focus:outline-none focus-visible:outline-none",
                  }}
                />
              </Box>

              <Box mt={4} padding={3} background="#FCE4EC" borderRadius="lg">
                <Text fontSize="sm" color="#68152D" fontWeight="semibold">
                  Currently viewing
                </Text>
                <Text fontSize="sm" color="#68152D">
                  {formatDate(day)}
                </Text>
              </Box>
            </Box>

            <Box
              borderWidth="1px"
              borderColor="gray.200"
              borderRadius="xl"
              padding={4}
              background="white"
            >
              <Heading fontSize="lg" fontWeight="bold" color="#68152D" mb={3}>
                Reserve Laptops
              </Heading>

              <VStack align="stretch" gap={4}>
                <Box>
                  <Text fontWeight="medium" mb={2}>
                    Period
                  </Text>
                  <select
                    value={period}
                    onChange={(event) => {
                      setPeriod(event.target.value as typeof period);
                      setMessage("");
                    }}
                    style={{
                      width: "100%",
                      height: "40px",
                      padding: "0 12px",
                      border: "1px solid #E2E8F0",
                      borderRadius: "6px",
                      background: "white",
                    }}
                  >
                    <option value="P1">Period 1</option>
                    <option value="P2">Period 2</option>
                    <option value="P3">Period 3</option>
                    <option value="LUNCH">Lunch</option>
                    <option value="P4">Period 4</option>
                  </select>
                </Box>

                <Box>
                  <Text fontWeight="medium" mb={2}>
                    Room Number
                  </Text>
                  <Input
                    value={roomNumber}
                    onChange={(event) => setRoomNumber(event.target.value)}
                    placeholder="Enter your room number"
                    background="white"
                  />
                </Box>

                <Box>
                  <Text fontWeight="medium" mb={2}>
                    Number of Laptops
                  </Text>
                  <Input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    background="white"
                  />
                </Box>

                <Box background="#FCE4EC" borderRadius="lg" padding={4}>
                  {availabilityQuery.isLoading ? (
                    <Text color="#68152D" fontSize="sm">
                      Checking availability...
                    </Text>
                  ) : (
                    <VStack align="stretch" gap={1}>
                      <HStack justify="space-between" align="center">
                        <Text color="#68152D" fontWeight="semibold">
                          Availability for {period}
                        </Text>
                        <Heading fontSize="2xl" color="#68152D" lineHeight="1">
                          {availabilityQuery.data?.available ?? 0}
                        </Heading>
                      </HStack>

                      <HStack justify="space-between" align="center">
                        <Text color="#68152D" fontSize="sm">
                          {availabilityQuery.data?.reserved ?? 0} reserved
                        </Text>
                        <Text color="#68152D" fontSize="xs">
                          available
                        </Text>
                      </HStack>
                    </VStack>
                  )}
                </Box>

                {message && (
                  <Box
                    padding={3}
                    borderRadius="md"
                    background={
                      message.includes("saved") ? "green.50" : "red.50"
                    }
                  >
                    <Text
                      fontSize="sm"
                      color={
                        message.includes("saved") ? "green.700" : "red.700"
                      }
                    >
                      {message}
                    </Text>
                  </Box>
                )}

                <Button
                  background="#68152D"
                  color="white"
                  _hover={{ background: "#86152F" }}
                  onClick={handleReservation}
                  loading={createReservation.isLoading}
                  disabled={
                    availabilityQuery.isLoading ||
                    (availabilityQuery.data?.available ?? 0) < 1
                  }
                >
                  Reserve Laptops
                </Button>
              </VStack>
            </Box>
          </Grid>

          <Box
            mt={4}
            p={3}
            borderWidth="1px"
            borderColor="#E8B4C5"
            borderRadius="lg"
            bg="white"
          >
            <Heading fontSize="lg" color="#68152D" mb={3}>
              My Reservations
            </Heading>

            {myReservationsQuery.isLoading ? (
              <Text fontSize="sm" color="gray.500">
                Loading your reservations...
              </Text>
            ) : myReservations.length === 0 ? (
              <Text fontSize="sm" color="gray.500">
                You have no laptop reservations for this date.
              </Text>
            ) : (
              <Grid
                templateColumns={{
                  base: "1fr",
                  sm: "repeat(2, minmax(0, 1fr))",
                  lg: "repeat(4, minmax(0, 1fr))",
                }}
                gap={2}
              >
                {myReservations.map((reservation) => (
                  <Box
                    key={reservation.id}
                    p={2}
                    borderRadius="md"
                    bg="#FCE4EC"
                    borderWidth="1px"
                    borderColor="#E8B4C5"
                    minW={0}
                    gridColumn={
                      editingReservationId === reservation.id
                        ? "1 / -1"
                        : "auto"
                    }
                  >
                    {editingReservationId === reservation.id ? (
                      <VStack align="stretch" gap={3}>
                        <Text fontWeight="bold" color="#68152D">
                          Edit Reservation
                        </Text>

                        <Box>
                          <Text fontSize="sm" mb={1}>
                            Period
                          </Text>
                          <select
                            value={editPeriod}
                            onChange={(event) =>
                              setEditPeriod(
                                event.target.value as typeof editPeriod,
                              )
                            }
                            style={{
                              width: "100%",
                              height: "40px",
                              padding: "0 12px",
                              border: "1px solid #E2E8F0",
                              borderRadius: "6px",
                              background: "white",
                            }}
                          >
                            <option value="P1">Period 1</option>
                            <option value="P2">Period 2</option>
                            <option value="P3">Period 3</option>
                            <option value="LUNCH">Lunch</option>
                            <option value="P4">Period 4</option>
                          </select>
                        </Box>

                        <Box>
                          <Text fontSize="sm" mb={1}>
                            Number of laptops
                          </Text>
                          <Input
                            type="number"
                            min={1}
                            value={editQuantity}
                            onChange={(event) =>
                              setEditQuantity(event.target.value)
                            }
                            bg="white"
                          />
                        </Box>

                        <HStack wrap="wrap">
                          <Button
                            size="sm"
                            bg="#68152D"
                            color="white"
                            _hover={{ bg: "#501023" }}
                            loading={updateReservation.isLoading}
                            onClick={() => {
                              const quantity = Number(editQuantity);

                              if (!Number.isInteger(quantity) || quantity < 1) {
                                setMessage("Please enter a valid quantity.");
                                return;
                              }

                              updateReservation.mutate({
                                reservationId: reservation.id,
                                period: editPeriod,
                                quantity,
                              });

                              setEditingReservationId(null);
                            }}
                          >
                            Save Changes
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingReservationId(null)}
                          >
                            Cancel Edit
                          </Button>
                        </HStack>
                      </VStack>
                    ) : (
                      <>
                        <HStack justify="space-between" gap={1} mb={2}>
                          <Text
                            fontWeight="bold"
                            color="#68152D"
                            fontSize="sm"
                            whiteSpace="nowrap"
                          >
                            {reservation.period === "LUNCH"
                              ? "Lunch"
                              : `Period ${reservation.period.replace("P", "")}`}
                          </Text>

                          <Text
                            fontWeight="semibold"
                            color="#68152D"
                            fontSize="xs"
                            whiteSpace="nowrap"
                          >
                            {reservation.quantity} laptops
                          </Text>
                        </HStack>

                        <HStack gap={1}>
                          <Button
                            size="xs"
                            flex="1"
                            minW={0}
                            bg="white"
                            color="black"
                            border="1px solid #68152D"
                            _hover={{ bg: "#FCE4EC" }}
                            onClick={() => {
                              setEditingReservationId(reservation.id);
                              setEditPeriod(reservation.period);
                              setEditQuantity(String(reservation.quantity));
                              setConfirmCancelReservationId(null);
                            }}
                          >
                            Edit
                          </Button>

                          <Button
                            size="xs"
                            flex="1"
                            minW={0}
                            bg="white"
                            color="#C53030"
                            border="1px solid #68152D"
                            _hover={{ bg: "#FCE4EC" }}
                            onClick={() =>
                              setConfirmCancelReservationId(reservation.id)
                            }
                          >
                            Cancel
                          </Button>
                        </HStack>

                        {confirmCancelReservationId === reservation.id && (
                          <Box mt={2} p={2} bg="white" borderRadius="md">
                            <Text fontSize="xs" mb={2}>
                              Are you sure you want to cancel this reservation?
                            </Text>

                            <VStack align="stretch" gap={1}>
                              <Button
                                size="xs"
                                colorScheme="red"
                                loading={cancelReservation.isLoading}
                                onClick={() => {
                                  cancelReservation.mutate({
                                    reservationId: reservation.id,
                                  });
                                  setConfirmCancelReservationId(null);
                                }}
                              >
                                Yes, Cancel Reservation
                              </Button>

                              <Button
                                size="xs"
                                variant="outline"
                                onClick={() =>
                                  setConfirmCancelReservationId(null)
                                }
                              >
                                Keep Reservation
                              </Button>
                            </VStack>
                          </Box>
                        )}
                      </>
                    )}
                  </Box>
                ))}
              </Grid>
            )}
          </Box>

          <Box borderTop="5px solid" borderColor="#68152D" my={5} />

          <Box
            mt={4}
            p={4}
            borderWidth="1px"
            borderColor="#E8B4C5"
            borderRadius="lg"
            bg="white"
          >
            <VStack align="stretch" gap={4}>
              <Box>
                <Heading fontSize="lg" color="#68152D" mb={3}>
                  Laptop Inventory
                </Heading>

                <Box bg="#FCE4EC" borderRadius="md" p={3}>
                  <Text fontSize="xl" fontWeight="bold" color="black">
                    {new Date().toLocaleDateString("en-CA", {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </Text>

                  <Text fontSize="sm" color="#68152D" mt={1}>
                    For teachers with laptop reservations for today, please fill
                    in which students are using designated laptops and/or report
                    any problems.
                  </Text>
                </Box>
              </Box>

              <Box>
                <HStack wrap="wrap" gap={2}>
                  <Button
                    size="sm"
                    variant="outline"
                    borderColor="#68152D"
                    color="#68152D"
                    bg="white"
                    _hover={{ bg: "#FCE4EC" }}
                    onClick={() => setInventoryPeriodManual(false)}
                  >
                    Current Period
                  </Button>

                  {(["P1", "P2", "P3", "LUNCH", "P4"] as const).map(
                    (periodOption) => (
                      <Button
                        key={periodOption}
                        size="sm"
                        bg={
                          inventoryPeriod === periodOption ? "#68152D" : "white"
                        }
                        color={
                          inventoryPeriod === periodOption ? "white" : "#68152D"
                        }
                        border="1px solid #68152D"
                        _hover={{ bg: "#FCE4EC", color: "#68152D" }}
                        onClick={() => {
                          setInventoryPeriod(periodOption);
                          setInventoryPeriodManual(true);
                          setSelectedLaptop(null);
                          setLaptopAction(null);
                        }}
                      >
                        {periodOption === "LUNCH"
                          ? "Lunch"
                          : `P${periodOption.replace("P", "")}`}
                      </Button>
                    ),
                  )}
                </HStack>
              </Box>

              <HStack justify="space-between" wrap="wrap">
                <Text fontWeight="semibold" color="#68152D">
                  {inventoryPeriod === "LUNCH"
                    ? "Lunch"
                    : `Period ${inventoryPeriod.replace("P", "")}`}
                </Text>

                {laptopsLeftToAssign !== null && (
                  <Text
                    fontSize="sm"
                    fontWeight="semibold"
                    fontStyle="italic"
                    color="#C53030"
                  >
                    {laptopsLeftToAssign}{" "}
                    {laptopsLeftToAssign === 1 ? "laptop" : "laptops"} left to
                    assign
                  </Text>
                )}
              </HStack>

              <HStack wrap="wrap" gap={3}>
                <HStack gap={1}>
                  <Box
                    w="12px"
                    h="12px"
                    borderRadius="sm"
                    bg="#E8F5E9"
                    border="1px solid"
                    borderColor="green.300"
                  />
                  <Text fontSize="xs" color="gray.600">
                    Available
                  </Text>
                </HStack>
                <HStack gap={1}>
                  <Box
                    w="12px"
                    h="12px"
                    borderRadius="sm"
                    bg="#FCE4EC"
                    border="1px solid"
                    borderColor="#D94A78"
                  />
                  <Text fontSize="xs" color="gray.600">
                    In Use
                  </Text>
                </HStack>
                <HStack gap={1}>
                  <Box
                    w="12px"
                    h="12px"
                    borderRadius="sm"
                    bg="gray.200"
                    border="1px solid"
                    borderColor="gray.400"
                  />
                  <Text fontSize="xs" color="gray.600">
                    Out for Repair
                  </Text>
                </HStack>
              </HStack>

              {inventoryForPeriodQuery.isLoading ? (
                <Text fontSize="sm" color="gray.500">
                  Loading laptop inventory...
                </Text>
              ) : inventoryForPeriodQuery.isError ? (
                <Text fontSize="sm" color="red.600">
                  Unable to load the laptop inventory. Please try again.
                </Text>
              ) : (inventoryForPeriodQuery.data ?? []).length === 0 ? (
                <Text fontSize="sm" color="gray.500">
                  No laptops are currently listed in the inventory.
                </Text>
              ) : (
                <Grid
                  templateColumns="repeat(auto-fill, minmax(68px, 1fr))"
                  gap={2}
                >
                  {(inventoryForPeriodQuery.data ?? []).map((asset) => {
                    const isOutForRepair = asset.status === "OUT_FOR_REPAIR";
                    const isInUse = Boolean(asset.assignment);
                    const isSelected = selectedLaptop?.id === asset.id;

                    return (
                      <Box
                        key={asset.id}
                        borderWidth={isSelected ? "2px" : "1px"}
                        borderColor={
                          isSelected
                            ? "#68152D"
                            : isOutForRepair
                              ? "gray.400"
                              : isInUse
                                ? "#D94A78"
                                : "green.300"
                        }
                        borderRadius="md"
                        bg={
                          isOutForRepair
                            ? "gray.200"
                            : isInUse
                              ? "#FCE4EC"
                              : "#E8F5E9"
                        }
                        p={2}
                        textAlign="center"
                        cursor={isOutForRepair ? "not-allowed" : "pointer"}
                        onClick={() => {
                          if (isOutForRepair) return;

                          if (selectedLaptop?.id === asset.id) {
                            setSelectedLaptop(null);
                            setLaptopAction(null);
                            setStudentName("");
                          } else {
                            setSelectedLaptop({
                              id: asset.id,
                              assetNumber: asset.assetNumber,
                            });
                            setLaptopAction(null);
                            setStudentName("");
                          }
                        }}
                      >
                        <Text fontWeight="bold" color="gray.800">
                          {asset.assetNumber}
                        </Text>
                        <Text fontSize="2xs" color="gray.700">
                          {isOutForRepair
                            ? "Out for Repair"
                            : isInUse
                              ? "In Use"
                              : "Available"}
                        </Text>

                        {isSelected && (
                          <VStack mt={2} gap={1}>
                            {isInUse ? (
                              <Button
                                size="xs"
                                width="100%"
                                minW={0}
                                whiteSpace="normal"
                                height="auto"
                                minH="28px"
                                px={1}
                                fontSize="2xs"
                                lineHeight="short"
                                bg="#68152D"
                                color="white"
                                _hover={{ bg: "#86152F" }}
                                loading={returnLaptop.isLoading}
                                disabled={returnLaptop.isLoading}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  if (asset.assignment?.id) {
                                    returnLaptop.mutate({
                                      assignmentId: asset.assignment.id,
                                    });
                                  }
                                }}
                              >
                                Make Available
                              </Button>
                            ) : (
                              <Button
                                size="xs"
                                width="100%"
                                bg="#68152D"
                                color="white"
                                _hover={{ bg: "#86152F" }}
                                onClick={(event) => {
                                  event.stopPropagation();

                                  if (
                                    currentUserQuery.data?.userRole !==
                                      "ADMIN" &&
                                    !myPeriodReservation
                                  ) {
                                    setShowReservationWarning(true);
                                    return;
                                  }

                                  setLaptopAction("ASSIGN");
                                }}
                              >
                                Assign
                              </Button>
                            )}

                            <Button
                              size="xs"
                              width="100%"
                              bg="white"
                              color="#68152D"
                              border="1px solid #68152D"
                              _hover={{ bg: "#FCE4EC" }}
                              onClick={(event) => {
                                event.stopPropagation();
                                setLaptopAction("PROBLEM");
                              }}
                            >
                              Problem
                            </Button>
                          </VStack>
                        )}
                      </Box>
                    );
                  })}
                </Grid>
              )}
            </VStack>
          </Box>

          {currentUserQuery.data?.userRole === "ADMIN" && (
            <Box mt={4}>
              <Button
                bg="#68152D"
                color="white"
                _hover={{ bg: "#86152F" }}
                size="sm"
                onClick={() => setManageInventoryOpen(!manageInventoryOpen)}
              >
                {manageInventoryOpen ? "Close" : "Manage Inventory"}
              </Button>

              {manageInventoryOpen && (
                <Box
                  mt={3}
                  p={3}
                  borderWidth="1px"
                  borderColor="#E8B4C5"
                  borderRadius="md"
                  bg="white"
                >
                  <Heading fontSize="md" color="#68152D" mb={3}>
                    Inventory Management
                  </Heading>

                  <Text fontSize="sm" mb={2} color="gray.700">
                    Add new laptops to the inventory.
                  </Text>

                  <HStack>
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={inventoryQuantity}
                      onChange={(event) =>
                        setInventoryQuantity(event.target.value)
                      }
                      maxW="120px"
                    />

                    <Button
                      bg="#68152D"
                      color="white"
                      _hover={{ bg: "#86152F" }}
                      loading={addInventory.isLoading}
                      disabled={
                        addInventory.isLoading ||
                        !Number.isInteger(Number(inventoryQuantity)) ||
                        Number(inventoryQuantity) < 1 ||
                        Number(inventoryQuantity) > 100
                      }
                      onClick={() =>
                        addInventory.mutate({
                          quantity: Number(inventoryQuantity),
                        })
                      }
                    >
                      Add Laptops
                    </Button>
                  </HStack>

                  <Box mt={3} p={3} borderRadius="md" bg="#FFF8FA">
                    <Text fontSize="sm" mb={2} color="gray.700">
                      Select a laptop in the inventory grid to retire it.
                    </Text>

                    <Button
                      size="sm"
                      bg="#68152D"
                      color="white"
                      _hover={{ bg: "#86152F" }}
                      disabled={!selectedLaptop || updateAssetStatus.isLoading}
                      onClick={() => setShowRetireConfirmation(true)}
                    >
                      Retire Selected Laptop
                    </Button>

                    {showRetireConfirmation && selectedLaptop && (
                      <Box mt={3}>
                        <Text fontSize="sm" mb={2}>
                          Are you sure you want to retire laptop #
                          {selectedLaptop.assetNumber}? It will be removed from
                          the inventory grid.
                        </Text>

                        <HStack>
                          <Button
                            size="sm"
                            bg="#68152D"
                            color="white"
                            loading={updateAssetStatus.isLoading}
                            onClick={() => {
                              updateAssetStatus.mutate({
                                assetId: selectedLaptop.id,
                                status: "RETIRED",
                              });
                              setShowRetireConfirmation(false);
                            }}
                          >
                            Confirm Retirement
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setShowRetireConfirmation(false)}
                          >
                            Cancel
                          </Button>
                        </HStack>
                      </Box>
                    )}
                  </Box>

                  <Box borderTop="1px solid" borderColor="gray.200" my={4} />

                  <Heading fontSize="sm" color="#68152D" mb={3}>
                    Laptops Out for Repair
                  </Heading>

                  {openIssueReportsQuery.data?.length === 0 && (
                    <Text fontSize="sm" color="gray.500">
                      There are currently no unresolved problem reports.
                    </Text>
                  )}

                  <VStack align="stretch" gap={3}>
                    {openIssueReportsQuery.data?.map((report) => (
                      <Box
                        key={report.id}
                        p={3}
                        borderWidth="1px"
                        borderColor="#D94A78"
                        borderRadius="md"
                        bg="#FFF5F7"
                      >
                        <Text fontWeight="bold">
                          Laptop #{report.asset.assetNumber}
                        </Text>

                        <Text fontSize="sm">
                          Last assigned to:{" "}
                          {report.asset.lastAssignedStudent || "Not recorded"}
                        </Text>

                        <Text fontSize="sm" mt={1}>
                          Problem: {report.description}
                        </Text>

                        <Text fontSize="xs" color="gray.500" mt={1}>
                          Reported:{" "}
                          {new Date(report.createdAt).toLocaleDateString()}
                        </Text>

                        <Button
                          size="sm"
                          mt={3}
                          bg="#68152D"
                          color="white"
                          loading={updateAssetStatus.isLoading}
                          disabled={updateAssetStatus.isLoading}
                          onClick={() =>
                            updateAssetStatus.mutate({
                              assetId: report.assetId,
                              status: "ACTIVE",
                            })
                          }
                        >
                          Restore to Available
                        </Button>
                      </Box>
                    ))}
                  </VStack>
                </Box>
              )}
            </Box>
          )}
          {showReservationWarning && (
            <Box
              position="fixed"
              top={0}
              left={0}
              width="100vw"
              height="100vh"
              bg="blackAlpha.600"
              zIndex={2000}
              display="flex"
              alignItems="center"
              justifyContent="center"
              p={4}
            >
              <Box
                bg="white"
                borderRadius="lg"
                p={6}
                width="100%"
                maxW="400px"
                boxShadow="xl"
              >
                <Heading fontSize="lg" mb={3}>
                  Reservation Required
                </Heading>

                <Text mb={4}>
                  You need to reserve laptops for this period before assigning
                  one to a student.
                </Text>

                <Button
                  bg="#68152D"
                  color="white"
                  onClick={() => setShowReservationWarning(false)}
                >
                  OK
                </Button>
              </Box>
            </Box>
          )}
          {selectedLaptop && laptopAction === "ASSIGN" && (
            <Box
              position="fixed"
              top={0}
              left={0}
              width="100vw"
              height="100vh"
              bg="blackAlpha.600"
              zIndex={2100}
              display="flex"
              alignItems="center"
              justifyContent="center"
              p={4}
            >
              <Box
                bg="white"
                color="black"
                borderRadius="lg"
                p={6}
                width="100%"
                maxW="400px"
                boxShadow="xl"
              >
                <Heading fontSize="lg" mb={2}>
                  Assign Laptop #{selectedLaptop.assetNumber}
                </Heading>

                <Text fontSize="sm" mb={3}>
                  Enter the student&apos;s name.
                </Text>

                <Input
                  bg="white"
                  color="black"
                  placeholder="Student name"
                  value={studentName}
                  onChange={(event) => setStudentName(event.target.value)}
                  mb={4}
                />

                <HStack>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setLaptopAction(null);
                      setStudentName("");
                    }}
                  >
                    Cancel
                  </Button>

                  <Button
                    bg="#68152D"
                    color="white"
                    loading={assignLaptop.isLoading}
                    disabled={assignLaptop.isLoading || !studentName.trim()}
                    onClick={() =>
                      assignLaptop.mutate({
                        ...(myPeriodReservation
                          ? { reservationId: myPeriodReservation.id }
                          : {}),
                        assetId: selectedLaptop.id,
                        day: new Date().toLocaleDateString("en-CA"),
                        period: inventoryPeriod,
                        studentName: studentName.trim(),
                      })
                    }
                  >
                    Save Assignment
                  </Button>
                </HStack>
              </Box>
            </Box>
          )}

          {selectedLaptop && laptopAction === "PROBLEM" && (
            <Box
              position="fixed"
              top={0}
              left={0}
              width="100vw"
              height="100vh"
              bg="blackAlpha.600"
              zIndex={2100}
              display="flex"
              alignItems="center"
              justifyContent="center"
              p={4}
            >
              <Box
                bg="white"
                color="black"
                borderRadius="lg"
                p={6}
                width="100%"
                maxW="400px"
                boxShadow="xl"
              >
                <Heading fontSize="lg" mb={2}>
                  Report a Problem – Laptop #{selectedLaptop.assetNumber}
                </Heading>

                <Text fontSize="sm" mb={3}>
                  Describe the problem with this laptop.
                </Text>

                <Textarea
                  bg="white"
                  color="black"
                  placeholder="Describe the issue..."
                  value={problemDescription}
                  onChange={(event) =>
                    setProblemDescription(event.target.value)
                  }
                  rows={4}
                  mb={4}
                />

                <HStack>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setLaptopAction(null);
                      setProblemDescription("");
                    }}
                  >
                    Cancel
                  </Button>

                  <Button
                    bg="#68152D"
                    color="white"
                    loading={reportLaptopIssue.isLoading}
                    disabled={
                      reportLaptopIssue.isLoading ||
                      problemDescription.trim().length < 5
                    }
                    onClick={() =>
                      reportLaptopIssue.mutate({
                        assetId: selectedLaptop.id,
                        description: problemDescription.trim(),
                      })
                    }
                  >
                    Submit Report
                  </Button>
                </HStack>
              </Box>
            </Box>
          )}
        </VStack>
      </Container>
    </Box>
  );
};

export const getServerSideProps: GetServerSideProps = async (context) => {
  const { redirect, session } = await appAuthRedirect({ context });

  if (redirect) {
    return {
      redirect,
    };
  }

  const messages = await getMessages(context);

  return {
    props: {
      session,
      messages,
    },
  };
};

export default LaptopReservationsPage;
