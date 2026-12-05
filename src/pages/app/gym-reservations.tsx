import {
  Box,
  Button,
  Container,
  Grid,
  HStack,
  Heading,
  Text,
  Textarea,
  VStack,
} from "@chakra-ui/react";
import { GetServerSideProps } from "next";
import { useEffect, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";

import { getMessages } from "../../messages/getMessages";
import { appAuthRedirect } from "../../server/nextMiddleware/appAuthRedirect";
import { trpc } from "../../utils/trpc";

type GymPeriod = "LUNCH" | "AFTER_SCHOOL";
type PageView = "DAY" | "RESERVATION";

const getDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const formatDate = (date: Date) =>
  date.toLocaleDateString("en-CA", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

const GymReservationsPage = () => {
  const [day, setDay] = useState(new Date());
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [view, setView] = useState<PageView>("DAY");
  const dayViewRef = useRef<HTMLDivElement>(null);

  const [selectedPeriod, setSelectedPeriod] = useState<GymPeriod>("LUNCH");
  const [selectedGyms, setSelectedGyms] = useState<number[]>([]);

  const [reason, setReason] = useState("");
  const [editingReservationId, setEditingReservationId] = useState<
    string | null
  >(null);

  const [newReasonOpen, setNewReasonOpen] = useState(false);
  const [editFormOpen, setEditFormOpen] = useState(false);
  const [message, setMessage] = useState("");

  const dateKey = getDateKey(day);

  const utils = trpc.useUtils();
  const currentUserQuery = trpc.user.get.useQuery();

  const reservationsQuery = trpc.gymReservation.getReservationsForDay.useQuery({
    day: dateKey,
  });

  useEffect(() => {
    if (view === "DAY" && !reservationsQuery.isLoading) {
      const timer = setTimeout(() => {
        dayViewRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "end",
        });
      }, 150);

      return () => clearTimeout(timer);
    }
  }, [view, day, reservationsQuery.isLoading]);

  const reservations = reservationsQuery.data ?? [];
  const isAdmin = currentUserQuery.data?.userRole === "ADMIN";

  const editingReservation = reservations.find(
    (reservation) => reservation.id === editingReservationId,
  );

  const createReservation = trpc.gymReservation.createReservation.useMutation({
    onSuccess: async () => {
      await utils.gymReservation.getReservationsForDay.invalidate({
        day: dateKey,
      });

      setNewReasonOpen(false);
      setSelectedGyms([]);
      setReason("");
      setView("DAY");
      setMessage("Your gym reservation has been saved.");
    },
    onError: (error) => {
      setMessage(error.message);
    },
  });

  const updateReservation = trpc.gymReservation.updateReservation.useMutation({
    onSuccess: async () => {
      await utils.gymReservation.getReservationsForDay.invalidate({
        day: dateKey,
      });

      setEditFormOpen(false);
      setEditingReservationId(null);
      setSelectedGyms([]);
      setReason("");
      setView("DAY");
      setMessage("Your gym reservation has been updated.");
    },
    onError: (error) => {
      setMessage(error.message);
    },
  });

  const deleteReservation = trpc.gymReservation.deleteReservation.useMutation({
    onSuccess: async () => {
      await utils.gymReservation.getReservationsForDay.invalidate({
        day: dateKey,
      });
      setMessage("The reservation has been deleted.");
    },
    onError: (error) => {
      setMessage(error.message);
    },
  });

  const getReservationForGym = (period: GymPeriod, gymNumber: number) =>
    reservations.find(
      (reservation) =>
        reservation.period === period &&
        reservation.gyms.some((gym) => gym.gymNumber === gymNumber),
    );

  const handleDateChange = (newDay: Date | undefined) => {
    if (!newDay) return;

    setDay(newDay);
    setSelectedGyms([]);
    setMessage("");
  };

  const openNewReservation = () => {
    setMessage("");
    setEditingReservationId(null);
    setSelectedPeriod("LUNCH");
    setSelectedGyms([]);
    setReason("");
    setView("RESERVATION");
  };

  const handleGymClick = (gymNumber: number) => {
    setMessage("");

    setSelectedGyms((current) =>
      current.includes(gymNumber)
        ? current.filter((number) => number !== gymNumber)
        : [...current, gymNumber],
    );
  };

  const openNewReasonForm = () => {
    if (selectedGyms.length === 0) return;

    setReason("");
    setMessage("");
    setNewReasonOpen(true);
  };

  const openEditReservation = (reservation: (typeof reservations)[number]) => {
    setEditingReservationId(reservation.id);
    setSelectedPeriod(reservation.period);
    setSelectedGyms(reservation.gyms.map((gym) => gym.gymNumber));
    setReason(reservation.reason);
    setMessage("");
    setEditFormOpen(true);
  };

  const closeNewReasonForm = () => {
    setNewReasonOpen(false);
    setReason("");
  };

  const closeEditForm = () => {
    setEditFormOpen(false);
    setEditingReservationId(null);
    setReason("");
    setSelectedGyms([]);
  };

  const saveNewReservation = () => {
    setMessage("");

    if (!reason.trim()) {
      setMessage("Please enter a reason for the reservation.");
      return;
    }

    createReservation.mutate({
      day: dateKey,
      period: selectedPeriod,
      reason: reason.trim(),
      gyms: selectedGyms,
    });
  };

  const saveEditedReservation = () => {
    setMessage("");

    if (!reason.trim()) {
      setMessage("Please enter a reason for the reservation.");
      return;
    }

    if (!editingReservationId || selectedGyms.length === 0) {
      setMessage("Please select at least one gym.");
      return;
    }

    updateReservation.mutate({
      reservationId: editingReservationId,
      day: dateKey,
      period: selectedPeriod,
      reason: reason.trim(),
      gyms: selectedGyms,
    });
  };

  const handleDelete = (reservation: (typeof reservations)[number]) => {
    const gymList = reservation.gyms
      .map((gym) => `Gym ${gym.gymNumber}`)
      .join(", ");

    if (
      window.confirm(
        `Delete this reservation (${gymList})? This will remove all gyms included in this reservation.`,
      )
    ) {
      deleteReservation.mutate({
        reservationId: reservation.id,
      });
    }
  };

  const renderGymCard = (
    period: GymPeriod,
    gymNumber: number,
    selectable: boolean,
  ) => {
    const reservation = getReservationForGym(period, gymNumber);

    const isSelected =
      selectable &&
      selectedPeriod === period &&
      selectedGyms.includes(gymNumber);

    const isOwner = reservation?.teacher.id === currentUserQuery.data?.id;

    return (
      <Box
        key={`${period}-${gymNumber}`}
        border="1px solid"
        borderColor={
          isSelected ? "#222222" : reservation ? "#9CA3AF" : "#D1D5DB"
        }
        borderRadius="lg"
        padding={3}
        minH="145px"
        background={isSelected ? "#333333" : reservation ? "#E5E7EB" : "white"}
        color={isSelected ? "white" : "#222222"}
        cursor={selectable && !reservation ? "pointer" : "default"}
        onClick={() => {
          if (selectable && !reservation) {
            handleGymClick(gymNumber);
          }
        }}
        _hover={
          selectable && !reservation
            ? {
                borderColor: "#555555",
                background: isSelected ? "#333333" : "#F3F4F6",
              }
            : {}
        }
      >
        <VStack align="stretch" gap={2}>
          <Heading
            size="sm"
            textAlign="center"
            color={isSelected ? "white" : "#222222"}
          >
            Gym {gymNumber}
          </Heading>

          <Box
            borderTop="1px solid"
            borderColor={isSelected ? "#777777" : "#C4C4C4"}
          />

          {reservation ? (
            <>
              <Text fontSize="sm" fontWeight="semibold" textAlign="center">
                {reservation.teacher.name || "Teacher"}
              </Text>

              <Text fontSize="sm" textAlign="center">
                {reservation.reason}
              </Text>

              {isOwner && (
                <Button
                  size="xs"
                  variant="outline"
                  borderColor="#555555"
                  color="#222222"
                  background="white"
                  onClick={(event) => {
                    event.stopPropagation();
                    openEditReservation(reservation);
                  }}
                >
                  Edit
                </Button>
              )}

              {isAdmin && (
                <Button
                  size="xs"
                  colorScheme="red"
                  variant="outline"
                  onClick={(event) => {
                    event.stopPropagation();
                    handleDelete(reservation);
                  }}
                >
                  Delete
                </Button>
              )}
            </>
          ) : (
            <Text
              fontSize="sm"
              textAlign="center"
              fontWeight="medium"
              color={isSelected ? "white" : "#555555"}
            >
              {isSelected ? "Selected" : "Available"}
            </Text>
          )}
        </VStack>
      </Box>
    );
  };

  const renderGymRow = (period: GymPeriod, selectable = false) => (
    <Box mt={4}>
      <Heading size="md" color="#222222" mb={3}>
        {period === "LUNCH" ? "Lunch" : "After School"}
      </Heading>

      <Grid
        templateColumns={{
          base: "repeat(2, minmax(0, 1fr))",
          md: "repeat(4, minmax(0, 1fr))",
        }}
        gap={3}
      >
        {[1, 2, 3, 4].map((gymNumber) =>
          renderGymCard(period, gymNumber, selectable),
        )}
      </Grid>
    </Box>
  );

  const renderDatePicker = () => (
    <Box
      border="1px solid"
      borderColor="gray.200"
      borderRadius="xl"
      padding={3}
      background="white"
      width="100%"
      maxW="340px"
      mx="auto"
    >
      <Heading size="sm" color="#222222" mb={2}>
        Select a Date
      </Heading>

      <Box display="flex" justifyContent="center">
        <DayPicker
          mode="single"
          month={calendarMonth}
          onMonthChange={setCalendarMonth}
          selected={day}
          onSelect={handleDateChange}
          modifiersStyles={{
            today: {
              color: "#333333",
              fontWeight: "bold",
              outline: "2px solid #777777",
              outlineOffset: "-2px",
              borderRadius: "8px",
            },
            selected: {
              backgroundColor: "#333333",
              color: "white",
              borderRadius: "8px",
              fontWeight: "bold",
            },
          }}
          classNames={{
            day_button:
              "outline-none focus:outline-none focus-visible:outline-none",
          }}
        />
      </Box>

      <Box mt={2} background="#F3F4F6" borderRadius="md" padding={2}>
        <Text fontSize="xs" color="#555555" fontWeight="semibold">
          Currently viewing
        </Text>
        <Text fontSize="sm" color="#222222">
          {formatDate(day)}
        </Text>
      </Box>
    </Box>
  );

  return (
    <Box background="#F4F4F4" minH="100vh" width="100%">
      <Container maxW="container.xl" py={6}>
        <VStack align="stretch" gap={5}>
          <HStack justify="space-between" wrap="wrap">
            <Heading color="#222222" size="xl">
              Gym Reservations
            </Heading>
          </HStack>

          {renderDatePicker()}

          {view === "DAY" ? (
            <Box
              ref={dayViewRef}
              border="1px solid"
              borderColor="gray.200"
              borderRadius="xl"
              padding={4}
              background="white"
            >
              <HStack justify="space-between" wrap="wrap" mb={3}>
                <Box>
                  <Heading size="md" color="#222222">
                    Day View
                  </Heading>
                  <Text fontSize="sm" color="#666666">
                    All gym reservations for {formatDate(day)}
                  </Text>
                </Box>

                <Button
                  background="#333333"
                  color="white"
                  _hover={{ background: "#555555" }}
                  onClick={openNewReservation}
                >
                  Make a Reservation
                </Button>
              </HStack>

              {reservationsQuery.isLoading ? (
                <Text color="#555555">Loading reservations...</Text>
              ) : (
                <>
                  {renderGymRow("LUNCH")}
                  {renderGymRow("AFTER_SCHOOL")}
                </>
              )}

              {message && (
                <Text mt={3} fontSize="sm" color="#555555">
                  {message}
                </Text>
              )}
            </Box>
          ) : (
            <Box
              border="1px solid"
              borderColor="gray.200"
              borderRadius="xl"
              padding={4}
              background="white"
            >
              <HStack justify="space-between" align="center" mb={2}>
                <Heading size="md" color="#222222">
                  Make a Reservation
                </Heading>

                <Button
                  size="sm"
                  variant="outline"
                  borderColor="#777777"
                  color="#333333"
                  background="white"
                  onClick={() => {
                    setView("DAY");
                    setSelectedGyms([]);
                    setMessage("");
                  }}
                >
                  Back to Day View
                </Button>
              </HStack>

              <Text fontSize="sm" color="#666666" mb={4}>
                Choose a time and select the gyms you need for {formatDate(day)}
                .
              </Text>

              {reservationsQuery.isLoading ? (
                <Text color="#555555">Loading reservations...</Text>
              ) : (
                <Grid
                  templateColumns={{
                    base: "1fr",
                    md: "minmax(0, 2fr) minmax(210px, 1fr)",
                  }}
                  gap={5}
                  alignItems="start"
                >
                  <Box>{renderGymRow(selectedPeriod, true)}</Box>

                  <Box
                    border="1px solid"
                    borderColor="gray.200"
                    borderRadius="lg"
                    padding={4}
                    background="#F9FAFB"
                  >
                    <Heading size="md" color="#222222" mb={3}>
                      Select a Time
                    </Heading>

                    <VStack align="stretch" gap={3}>
                      {(["LUNCH", "AFTER_SCHOOL"] as const).map((period) => {
                        const active = selectedPeriod === period;

                        return (
                          <Button
                            key={period}
                            minH="64px"
                            whiteSpace="normal"
                            background={active ? "#333333" : "white"}
                            color={active ? "white" : "#333333"}
                            border="1px solid"
                            borderColor={active ? "#333333" : "#D1D5DB"}
                            _hover={{
                              background: active ? "#555555" : "#F3F4F6",
                            }}
                            onClick={() => {
                              setSelectedPeriod(period);
                              setSelectedGyms([]);
                              setMessage("");
                            }}
                          >
                            {period === "LUNCH" ? "Lunch" : "After School"}
                          </Button>
                        );
                      })}
                    </VStack>

                    <Text fontSize="xs" color="#666666" mt={3}>
                      Select one or more available gyms.
                    </Text>
                  </Box>
                </Grid>
              )}

              {selectedGyms.length > 0 && (
                <Box mt={5}>
                  <Button
                    width="100%"
                    background="#333333"
                    color="white"
                    _hover={{ background: "#555555" }}
                    onClick={openNewReasonForm}
                  >
                    Reserve Selected Gyms ({selectedGyms.length})
                  </Button>
                </Box>
              )}

              {message && (
                <Text mt={3} fontSize="sm" color="#555555">
                  {message}
                </Text>
              )}
            </Box>
          )}
        </VStack>
      </Container>

      {/* New reservation: reason-only pop-up */}
      {newReasonOpen && (
        <Box
          position="fixed"
          inset={0}
          background="rgba(0, 0, 0, 0.55)"
          zIndex={1500}
          display="flex"
          alignItems="center"
          justifyContent="center"
          padding={4}
          onClick={closeNewReasonForm}
        >
          <Box
            width="100%"
            maxW="440px"
            background="white"
            borderRadius="xl"
            padding={5}
            boxShadow="xl"
            onClick={(event) => event.stopPropagation()}
          >
            <VStack align="stretch" gap={4}>
              <Heading size="lg" color="#222222">
                Reservation Details
              </Heading>

              <Box background="#F3F4F6" borderRadius="md" padding={3}>
                <Text fontSize="sm" color="#555555">
                  {formatDate(day)}
                </Text>
                <Text fontWeight="semibold" color="#222222">
                  {selectedPeriod === "LUNCH" ? "Lunch" : "After School"}
                </Text>
                <Text fontSize="sm" color="#555555">
                  {selectedGyms.map((gym) => `Gym ${gym}`).join(", ")}
                </Text>
              </Box>

              <Box>
                <Text fontWeight="semibold" mb={2} color="#222222">
                  Reason for the Reservation
                </Text>

                <Textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Enter the reason for the reservation..."
                  rows={3}
                  maxLength={500}
                  background="white"
                  color="#222222"
                />
              </Box>

              <HStack justify="flex-end">
                <Button
                  variant="outline"
                  color="#333333"
                  borderColor="#999999"
                  onClick={closeNewReasonForm}
                >
                  Cancel
                </Button>

                <Button
                  background="#333333"
                  color="white"
                  _hover={{ background: "#555555" }}
                  loading={createReservation.isLoading}
                  disabled={!reason.trim() || createReservation.isLoading}
                  onClick={saveNewReservation}
                >
                  Confirm Reservation
                </Button>
              </HStack>
            </VStack>
          </Box>
        </Box>
      )}

      {/* Editing: retain the fuller editing pop-up */}
      {editFormOpen && editingReservation && (
        <Box
          position="fixed"
          inset={0}
          background="rgba(0, 0, 0, 0.55)"
          zIndex={1500}
          display="flex"
          alignItems="center"
          justifyContent="center"
          padding={4}
          onClick={closeEditForm}
        >
          <Box
            width="100%"
            maxW="480px"
            maxH="90vh"
            overflowY="auto"
            background="white"
            borderRadius="xl"
            padding={5}
            boxShadow="xl"
            onClick={(event) => event.stopPropagation()}
          >
            <VStack align="stretch" gap={4}>
              <Heading size="lg" color="#222222">
                Edit Gym Reservation
              </Heading>

              <Text fontSize="sm" color="#555555">
                {formatDate(day)}
              </Text>

              <Box>
                <Text fontWeight="semibold" mb={2} color="#222222">
                  Time
                </Text>

                <HStack>
                  {(["LUNCH", "AFTER_SCHOOL"] as const).map((period) => (
                    <Button
                      key={period}
                      flex={1}
                      size="sm"
                      background={
                        selectedPeriod === period ? "#333333" : "#E5E7EB"
                      }
                      color={selectedPeriod === period ? "white" : "#222222"}
                      _hover={{
                        background:
                          selectedPeriod === period ? "#555555" : "#D1D5DB",
                      }}
                      onClick={() => {
                        setSelectedPeriod(period);
                        setSelectedGyms([]);
                      }}
                    >
                      {period === "LUNCH" ? "Lunch" : "After School"}
                    </Button>
                  ))}
                </HStack>
              </Box>

              <Box>
                <Text fontWeight="semibold" mb={2} color="#222222">
                  Select Gyms
                </Text>

                <VStack align="stretch" gap={2}>
                  {[1, 2, 3, 4].map((gymNumber) => {
                    const existingReservation = getReservationForGym(
                      selectedPeriod,
                      gymNumber,
                    );

                    const unavailable =
                      existingReservation !== undefined &&
                      existingReservation.id !== editingReservationId;

                    return (
                      <HStack
                        key={gymNumber}
                        justify="space-between"
                        padding={2}
                        border="1px solid"
                        borderColor="gray.200"
                        borderRadius="md"
                      >
                        <Text color="#222222">Gym {gymNumber}</Text>

                        <input
                          type="checkbox"
                          checked={selectedGyms.includes(gymNumber)}
                          disabled={unavailable}
                          onChange={(event) => {
                            setSelectedGyms((current) =>
                              event.target.checked
                                ? [...current, gymNumber]
                                : current.filter(
                                    (number) => number !== gymNumber,
                                  ),
                            );
                          }}
                        />

                        {unavailable && (
                          <Text fontSize="xs" color="#888888">
                            Already reserved
                          </Text>
                        )}
                      </HStack>
                    );
                  })}
                </VStack>
              </Box>

              <Box>
                <Text fontWeight="semibold" mb={2} color="#222222">
                  Reason for Reservation
                </Text>

                <Textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Enter the reason for reserving the gym(s)..."
                  rows={3}
                  maxLength={500}
                  background="white"
                  color="#222222"
                />
              </Box>

              <HStack justify="flex-end">
                <Button
                  variant="outline"
                  color="#333333"
                  borderColor="#999999"
                  onClick={closeEditForm}
                >
                  Cancel
                </Button>

                <Button
                  background="#333333"
                  color="white"
                  _hover={{ background: "#555555" }}
                  loading={updateReservation.isLoading}
                  disabled={
                    selectedGyms.length === 0 ||
                    !reason.trim() ||
                    updateReservation.isLoading
                  }
                  onClick={saveEditedReservation}
                >
                  Save Changes
                </Button>
              </HStack>
            </VStack>
          </Box>
        </Box>
      )}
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

export default GymReservationsPage;
