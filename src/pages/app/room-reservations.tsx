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
import { useEffect, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";

import { getMessages } from "../../messages/getMessages";
import { appAuthRedirect } from "../../server/nextMiddleware/appAuthRedirect";
import { trpc } from "../../utils/trpc";

type Student = {
  id: string;
  name: string;
  period: string;
  supportType: string;
  supportNotes: string;
  additionalDetails: string;
  teacherId: string;
  teacherName: string;
  reservationId: string | null;
  originalDate: string | null;
};

const RoomReservationsPage = () => {
  const currentUserQuery = trpc.user.get.useQuery();
  const [day, setDay] = useState(new Date());
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [studentName, setStudentName] = useState("");
  const [selectedPeriod, setSelectedPeriod] = useState("P1");
  const [supportType, setSupportType] = useState("QUIET_WORKSPACE");
  const [supportNotes, setSupportNotes] = useState("");
  const [additionalDetails, setAdditionalDetails] = useState("");
  const [editingDate, setEditingDate] = useState("");
  const [editingOriginalDate, setEditingOriginalDate] = useState("");

  // Separate student lists for every date.
  const [reservationsByDate, setReservationsByDate] = useState<
    Record<string, Student[]>
  >({});
  const [draftsRestored, setDraftsRestored] = useState(false);
  useEffect(() => {
    const userId = currentUserQuery.data?.id;

    if (!userId || draftsRestored) {
      return;
    }

    const storageKey = `room-reservation-drafts-${userId}`;

    try {
      const savedDrafts = localStorage.getItem(storageKey);

      if (savedDrafts) {
        const parsedDrafts = JSON.parse(savedDrafts) as Record<
          string,
          Student[]
        >;

        setReservationsByDate((current) => ({
          ...current,
          ...parsedDrafts,
        }));
      }
    } catch {
      console.error("Could not restore saved reservation drafts.");
    }

    setDraftsRestored(true);
  }, [currentUserQuery.data?.id, draftsRestored]);
  useEffect(() => {
    const userId = currentUserQuery.data?.id;

    if (!userId || !draftsRestored) {
      return;
    }

    const storageKey = `room-reservation-drafts-${userId}`;

    const draftsToSave: Record<string, Student[]> = {};

    Object.entries(reservationsByDate).forEach(([date, dateStudents]) => {
      const teacherDrafts = dateStudents.filter(
        (student) =>
          student.id.startsWith("draft-") && student.teacherId === userId,
      );

      if (teacherDrafts.length > 0) {
        draftsToSave[date] = teacherDrafts;
      }
    });

    try {
      localStorage.setItem(storageKey, JSON.stringify(draftsToSave));
    } catch {
      alert("Your drafts could not be saved automatically in this browser.");
    }
  }, [reservationsByDate, currentUserQuery.data?.id, draftsRestored]);
  useEffect(() => {
    const userId = currentUserQuery.data?.id;

    if (!userId) {
      return;
    }

    const hasUnsavedDrafts = Object.values(reservationsByDate).some(
      (dateStudents) =>
        dateStudents.some(
          (student) =>
            student.id.startsWith("draft-") && student.teacherId === userId,
        ),
    );

    if (!hasUnsavedDrafts) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [reservationsByDate, currentUserQuery.data?.id]);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [expandedTeacherGroups, setExpandedTeacherGroups] = useState<string[]>(
    [],
  );
  const [adminView, setAdminView] = useState<"mine" | "all">("mine");
  const [shouldScrollToForm, setShouldScrollToForm] = useState(false);
  const formRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showReview && shouldScrollToForm) {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      setShouldScrollToForm(false);
    }
  }, [showReview, shouldScrollToForm]);

  // Create a consistent date key.

  const dateKey = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;

  const calendarMonthKey = `${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, "0")}`;

  const reservationsQuery = trpc.roomReservation.getReservationsForDay.useQuery(
    { day: dateKey },
  );

  const countsQuery = trpc.roomReservation.getPeriodCountsForDay.useQuery({
    day: dateKey,
  });

  const reservationDatesQuery =
    trpc.roomReservation.getReservationDatesForMonth.useQuery(
      { month: calendarMonthKey },
      {
        enabled:
          currentUserQuery.data?.userRole !== "ADMIN" || adminView === "mine",
      },
    );

  const reservedDateKeys = new Set(
    currentUserQuery.data?.userRole === "ADMIN" && adminView === "all"
      ? []
      : (reservationDatesQuery.data ?? []),
  );

  const utils = trpc.useUtils();

  const moveStudentMutation = trpc.roomReservation.moveStudent.useMutation();
  const deleteStudentMutation =
    trpc.roomReservation.deleteStudent.useMutation();
  const deleteReservationMutation =
    trpc.roomReservation.deleteReservation.useMutation();
  const addStudentsMutation = trpc.roomReservation.addStudents.useMutation();
  const editDateReservationsQuery =
    trpc.roomReservation.getReservationsForDay.useQuery(
      { day: editingDate || dateKey },
      {
        enabled:
          editingStudentId !== null &&
          editingDate !== "" &&
          editingDate !== dateKey,
      },
    );
  const editDateCountsQuery =
    trpc.roomReservation.getPeriodCountsForDay.useQuery(
      { day: editingDate || dateKey },
      {
        enabled:
          editingStudentId !== null &&
          editingDate !== "" &&
          editingDate !== dateKey,
      },
    );

  useEffect(() => {
    if (!reservationsQuery.data) {
      return;
    }

    const loadedStudents: Student[] = reservationsQuery.data.flatMap(
      (reservation) =>
        reservation.periods.flatMap((periodReservation) =>
          periodReservation.students.map((student) => ({
            id: student.id,
            name: student.name,
            period: periodReservation.period,
            supportType: student.supportType,
            supportNotes: student.supportNotes ?? "",
            additionalDetails: student.additionalDetails ?? "",
            teacherId: reservation.teacher.id,
            teacherName:
              reservation.teacher.name ??
              reservation.teacher.email ??
              "Teacher",
            reservationId: reservation.id,
            originalDate: dateKey,
          })),
        ),
    );

    setReservationsByDate((current) => {
      // Preserve unsaved drafts while refreshing saved students.
      const existingDrafts = (current[dateKey] ?? []).filter((student) =>
        student.id.startsWith("draft-"),
      );

      return {
        ...current,
        [dateKey]: [...loadedStudents, ...existingDrafts],
      };
    });
  }, [reservationsQuery.data, dateKey]);

  // Students for the currently selected date.
  const students = reservationsByDate[dateKey] ?? [];

  // Update only the currently selected date.
  const setStudents = (updater: (current: Student[]) => Student[]) => {
    setReservationsByDate((current) => ({
      ...current,
      [dateKey]: updater(current[dateKey] ?? []),
    }));
  };

  const periodCounts = ["P1", "P2", "P3", "P4"].map((period) => ({
    period,
    count: countsQuery.data?.find((item) => item.period === period)?.count ?? 0,
  }));

  const resetForm = () => {
    setEditingStudentId(null);
    setStudentName("");
    setSelectedPeriod("P1");
    setSupportType("QUIET_WORKSPACE");
    setSupportNotes("");
    setAdditionalDetails("");
    setEditingDate("");
    setEditingOriginalDate("");
  };

  // Calculate occupancy without counting database students twice.
  // The database count includes every teacher; local changes adjust that
  // count for students added, removed, or moved in this unsaved draft.
  const getEffectivePeriodCount = (
    period: string,
    currentStudents: Student[] = students,
  ) => {
    const databaseCount =
      periodCounts.find((item) => item.period === period)?.count ?? 0;

    const baselineCount =
      reservationsQuery.data?.reduce(
        (total, reservation) =>
          total +
          reservation.periods.reduce(
            (periodTotal, periodReservation) =>
              periodTotal +
              (periodReservation.period === period
                ? periodReservation.students.length
                : 0),
            0,
          ),
        0,
      ) ?? 0;

    const currentSavedCount = currentStudents.filter(
      (student) =>
        student.period === period && !student.id.startsWith("draft-"),
    ).length;

    const currentDraftCount = currentStudents.filter(
      (student) => student.period === period && student.id.startsWith("draft-"),
    ).length;

    return (
      databaseCount + currentSavedCount - baselineCount + currentDraftCount
    );
  };

  const addStudent = () => {
    if (!studentName.trim()) {
      alert("Please enter a student name.");
      return;
    }

    if (!currentUserQuery.data) {
      alert("Your user information is still loading. Please try again.");
      return;
    }
    const currentUser = currentUserQuery.data;
    const currentCount = getEffectivePeriodCount(selectedPeriod);

    if (currentCount >= 15) {
      alert("This period is already at capacity.");
      return;
    }

    setStudents((current) => [
      ...current,
      {
        id: `draft-${Date.now()}`,
        name: studentName.trim(),
        period: selectedPeriod,
        supportType,
        supportNotes,
        additionalDetails,
        teacherId: currentUser.id,
        teacherName: currentUser.name ?? currentUser.email ?? "Current Teacher",
        reservationId: null,
        originalDate: null,
      },
    ]);

    setStudentName("");
    setSupportNotes("");
    setAdditionalDetails("");
    setSupportType("QUIET_WORKSPACE");
  };

  const removeStudent = async (id: string) => {
    const student = students.find((item) => item.id === id);

    if (!student) {
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to remove ${student.name} from this reservation?`,
    );

    if (!confirmed) {
      return;
    }

    try {
      // Permanently delete saved students from the database.
      if (!student.id.startsWith("draft-") && student.reservationId) {
        await deleteStudentMutation.mutateAsync({
          studentId: student.id,
        });
      }

      // Remove the student from the screen.
      setStudents((current) => current.filter((item) => item.id !== id));

      if (editingStudentId === id) {
        resetForm();
      }

      // Refresh the reservation list and period capacity counts.
      await Promise.all([
        utils.roomReservation.getReservationsForDay.invalidate({
          day: dateKey,
        }),
        utils.roomReservation.getPeriodCountsForDay.invalidate({
          day: dateKey,
        }),
      ]);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "An unexpected error occurred.";

      alert(`The student could not be removed.\n\n${message}`);
    }
  };

  const cancelTeacherReservation = async (
    teacherName: string,
    reservationId: string,
  ) => {
    const confirmed = window.confirm(
      `Are you sure you want to cancel ALL reservations for ${teacherName} on ${dateKey}?\n\nThis will remove all of this teacher's students across every period for that day.`,
    );

    if (!confirmed) {
      return;
    }

    try {
      await deleteReservationMutation.mutateAsync({
        reservationId,
      });

      // Remove this teacher's students from the displayed date.
      setReservationsByDate((current) => ({
        ...current,
        [dateKey]: (current[dateKey] ?? []).filter(
          (student) => student.reservationId !== reservationId,
        ),
      }));

      // Refresh reservations and capacity counts.
      await Promise.all([
        utils.roomReservation.getReservationsForDay.invalidate({
          day: dateKey,
        }),
        utils.roomReservation.getPeriodCountsForDay.invalidate({
          day: dateKey,
        }),
      ]);

      alert("The teacher's daily reservation was cancelled successfully.");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "An unexpected error occurred.";

      alert(`The reservation could not be cancelled.\n\n${message}`);
    }
  };

  const editStudent = (student: Student, studentDate: string = dateKey) => {
    setEditingStudentId(student.id);
    setEditingDate(studentDate);
    setEditingOriginalDate(studentDate);
    setStudentName(student.name);
    setSelectedPeriod(student.period);
    setSupportType(student.supportType);
    setSupportNotes(student.supportNotes);
    setAdditionalDetails(student.additionalDetails);
    setShouldScrollToForm(true);
  };

  const saveStudentEdit = async () => {
    if (!studentName.trim() || editingStudentId === null) {
      return;
    }

    const destinationDate = editingDate || editingOriginalDate || dateKey;

    let destinationStudents: Student[];
    let destinationReservations: typeof reservationsQuery.data;
    let destinationCounts: typeof countsQuery.data;

    if (destinationDate === dateKey) {
      destinationStudents = students;
      destinationReservations = reservationsQuery.data;
      destinationCounts = countsQuery.data;
    } else {
      if (!editDateReservationsQuery.data || !editDateCountsQuery.data) {
        alert(
          "The selected date is still loading. Please try again in a moment.",
        );
        return;
      }

      destinationReservations = editDateReservationsQuery.data;
      destinationCounts = editDateCountsQuery.data;

      destinationStudents = Object.prototype.hasOwnProperty.call(
        reservationsByDate,
        destinationDate,
      )
        ? (reservationsByDate[destinationDate] ?? [])
        : destinationReservations.flatMap((reservation) =>
            reservation.periods.flatMap((periodReservation) =>
              periodReservation.students.map((student) => ({
                id: student.id,
                name: student.name,
                period: periodReservation.period,
                supportType: student.supportType,
                supportNotes: student.supportNotes ?? "",
                additionalDetails: student.additionalDetails ?? "",
                teacherId: reservation.teacher.id,
                teacherName:
                  reservation.teacher.name ??
                  reservation.teacher.email ??
                  "Teacher",
                reservationId: reservation.id,
                originalDate: destinationDate,
              })),
            ),
          );
    }

    if (!destinationReservations || !destinationCounts) {
      alert(
        "Reservation information is still loading. Please try again in a moment.",
      );
      return;
    }

    const studentsForCapacity = destinationStudents.filter(
      (student) =>
        !(
          destinationDate === editingOriginalDate &&
          student.id === editingStudentId
        ),
    );

    const databaseCount =
      destinationCounts.find((item) => item.period === selectedPeriod)?.count ??
      0;

    const baselineCount = destinationReservations.reduce(
      (total, reservation) =>
        total +
        reservation.periods.reduce(
          (periodTotal, periodReservation) =>
            periodTotal +
            (periodReservation.period === selectedPeriod
              ? periodReservation.students.length
              : 0),
          0,
        ),
      0,
    );

    const currentSavedCount = studentsForCapacity.filter(
      (student) =>
        student.period === selectedPeriod && !student.id.startsWith("draft-"),
    ).length;

    const currentDraftCount = studentsForCapacity.filter(
      (student) =>
        student.period === selectedPeriod && student.id.startsWith("draft-"),
    ).length;

    const destinationCount =
      databaseCount + currentSavedCount - baselineCount + currentDraftCount;

    if (destinationCount >= 15) {
      alert("There is no space available on that date and period.");
      return;
    }

    const originalStudents = reservationsByDate[editingOriginalDate] ?? [];
    const studentBeingEdited = originalStudents.find(
      (student) => student.id === editingStudentId,
    );

    if (!studentBeingEdited) {
      alert(
        "We couldn't find that student in the original reservation. Please refresh and try again.",
      );
      return;
    }

    const updatedStudent: Student = {
      ...studentBeingEdited,
      name: studentName.trim(),
      period: selectedPeriod,
      supportType,
      supportNotes,
      additionalDetails,
      originalDate: studentBeingEdited.originalDate ?? editingOriginalDate,
    };

    try {
      let updatedReservationId = studentBeingEdited.reservationId;

      // Saved students are updated in the database.
      // Draft students remain local until submitted.
      if (
        studentBeingEdited.reservationId &&
        !studentBeingEdited.id.startsWith("draft-")
      ) {
        const result = await moveStudentMutation.mutateAsync({
          reservationId: studentBeingEdited.reservationId,
          studentId: studentBeingEdited.id,
          destinationDay: destinationDate,
          destinationPeriod: selectedPeriod as "P1" | "P2" | "P3" | "P4",
          student: {
            name: studentName.trim(),
            supportType: supportType as
              | "QUIET_WORKSPACE"
              | "ASSISTIVE_TECHNOLOGY"
              | "INDIVIDUAL_SUPPORT"
              | "SCRIBE"
              | "OTHER",
            supportNotes,
            additionalDetails,
          },
        });

        updatedReservationId = result.reservationId;
      }

      const finalUpdatedStudent: Student = {
        ...updatedStudent,
        reservationId: updatedReservationId,
        originalDate: destinationDate,
      };

      setReservationsByDate((current) => {
        if (destinationDate === editingOriginalDate) {
          return {
            ...current,
            [editingOriginalDate]: (current[editingOriginalDate] ?? []).map(
              (student) =>
                student.id === editingStudentId ? finalUpdatedStudent : student,
            ),
          };
        }

        const destinationBase = Object.prototype.hasOwnProperty.call(
          current,
          destinationDate,
        )
          ? (current[destinationDate] ?? [])
          : destinationStudents;

        return {
          ...current,
          [editingOriginalDate]: (current[editingOriginalDate] ?? []).filter(
            (student) => student.id !== editingStudentId,
          ),
          [destinationDate]: [...destinationBase, finalUpdatedStudent],
        };
      });

      // Refresh the saved reservation and capacity information.
      await Promise.all([
        utils.roomReservation.getReservationsForDay.invalidate({
          day: editingOriginalDate,
        }),
        utils.roomReservation.getPeriodCountsForDay.invalidate({
          day: editingOriginalDate,
        }),
        ...(destinationDate !== editingOriginalDate
          ? [
              utils.roomReservation.getReservationsForDay.invalidate({
                day: destinationDate,
              }),
              utils.roomReservation.getPeriodCountsForDay.invalidate({
                day: destinationDate,
              }),
            ]
          : []),
      ]);

      const dateParts = destinationDate.split("-").map(Number);

      setDay(
        new Date(
          dateParts[0] ?? new Date().getFullYear(),
          (dateParts[1] ?? 1) - 1,
          dateParts[2] ?? 1,
        ),
      );

      resetForm();
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "We couldn't save the student changes. Please try again.",
      );
    }
  };

  const toggleTeacherGroup = (groupKey: string) => {
    setExpandedTeacherGroups((current) =>
      current.includes(groupKey)
        ? current.filter((key) => key !== groupKey)
        : [...current, groupKey],
    );
  };
  const supportLabel = (value: string) => {
    const labels: Record<string, string> = {
      QUIET_WORKSPACE: "Quiet Workspace",
      ASSISTIVE_TECHNOLOGY: "Assistive Technology",
      INDIVIDUAL_SUPPORT: "Individual Support",
      SCRIBE: "Scribe",
      OTHER: "Other",
    };

    return labels[value] ?? value;
  };

  const formatDate = (date: Date) =>
    date.toLocaleDateString("en-CA", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });

  const getDateFromKey = (date: string) => {
    const dateParts = date.split("-").map(Number);
    const year = dateParts[0] ?? 2026;
    const month = dateParts[1] ?? 1;
    const dayOfMonth = dateParts[2] ?? 1;

    return new Date(year, month - 1, dayOfMonth);
  };

  const draftDates = Object.entries(reservationsByDate)
    .map(
      ([date, dateStudents]) =>
        [
          date,
          dateStudents.filter(
            (student) =>
              student.id.startsWith("draft-") &&
              student.teacherId === currentUserQuery.data?.id,
          ),
        ] as [string, Student[]],
    )
    .filter(([, draftStudents]) => draftStudents.length > 0)
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB));
  const totalDraftStudents = draftDates.reduce(
    (total, [, draftStudents]) => total + draftStudents.length,
    0,
  );
  const submitReservations = async () => {
    const currentUserId = currentUserQuery.data?.id;

    if (!currentUserId) {
      alert("Your user information is still loading. Please try again.");
      return;
    }

    const submissions = Object.entries(reservationsByDate).flatMap(
      ([date, dateStudents]) =>
        ["P1", "P2", "P3", "P4"].flatMap((period) => {
          const draftStudents = dateStudents.filter(
            (student) =>
              student.id.startsWith("draft-") &&
              student.teacherId === currentUserId &&
              student.period === period,
          );

          return draftStudents.length > 0
            ? [{ date, period, students: draftStudents }]
            : [];
        }),
    );

    if (submissions.length === 0) {
      alert("There are no new reservations to submit.");
      return;
    }

    const submittedIds: Record<string, string[]> = {};

    try {
      for (const submission of submissions) {
        await addStudentsMutation.mutateAsync({
          day: submission.date.slice(0, 10),
          period: submission.period as "P1" | "P2" | "P3" | "P4",
          students: submission.students.map((student) => ({
            name: student.name,
            supportType: student.supportType as
              | "QUIET_WORKSPACE"
              | "ASSISTIVE_TECHNOLOGY"
              | "INDIVIDUAL_SUPPORT"
              | "SCRIBE"
              | "OTHER",
            supportNotes: student.supportNotes || undefined,
            additionalDetails: student.additionalDetails || undefined,
          })),
        });

        submittedIds[submission.date] = [
          ...(submittedIds[submission.date] ?? []),
          ...submission.students.map((student) => student.id),
        ];
      }

      setReservationsByDate((current) => {
        const updated = { ...current };

        Object.entries(submittedIds).forEach(([date, ids]) => {
          const submittedSet = new Set(ids);

          updated[date] = (updated[date] ?? []).filter(
            (student) => !submittedSet.has(student.id),
          );
        });

        return updated;
      });

      await Promise.all(
        Object.keys(submittedIds).map((date) =>
          utils.roomReservation.getReservationsForDay.invalidate({
            day: date,
          }),
        ),
      );

      alert("Your reservations were submitted successfully.");
    } catch (error) {
      setReservationsByDate((current) => {
        const updated = { ...current };

        Object.entries(submittedIds).forEach(([date, ids]) => {
          const submittedSet = new Set(ids);

          updated[date] = (updated[date] ?? []).filter(
            (student) => !submittedSet.has(student.id),
          );
        });

        return updated;
      });

      const message =
        error instanceof Error
          ? error.message
          : "An unexpected error occurred.";

      alert(
        `Some reservations may not have been submitted. Successfully saved drafts have been removed from the pending list. Please check your reservations before trying again.\n\n${message}`,
      );
    }
  };
  if (showReview) {
    return (
      <Container maxW="container.2xl" paddingX={{ base: 2, lg: 4 }}>
        <VStack align="stretch" gap={6}>
          <Box>
            <Button
              colorScheme="gray"
              variant="outline"
              mb={4}
              onClick={() => setShowReview(false)}
            >
              ← Back to Preparation
            </Button>
            <Heading fontSize={{ base: "xl", lg: "3xl" }}>Final Review</Heading>
            <Text color="gray.500" mt={2}>
              Review all student reservations before submitting.
            </Text>
          </Box>

          {draftDates.length === 0 ? (
            <Box borderWidth="1px" borderRadius="lg" padding={5}>
              <Text color="gray.500">
                There are no reservations to review yet. Return to Preparation
                to add students.
              </Text>
            </Box>
          ) : (
            <>
              {draftDates.map(([date, dateStudents]) => {
                const reservationDate = getDateFromKey(date);
                return (
                  <Box
                    key={date}
                    borderWidth="1px"
                    borderRadius="lg"
                    padding={5}
                  >
                    <Heading fontSize="lg" mb={4}>
                      {formatDate(reservationDate)}
                    </Heading>
                    {["P1", "P2", "P3", "P4"].map((period) => {
                      const periodStudents = dateStudents.filter(
                        (student) => student.period === period,
                      );
                      if (periodStudents.length === 0) return null;
                      return (
                        <Box key={period} mb={4}>
                          <Text fontWeight="bold" mb={2}>
                            {period} — {periodStudents.length} student(s)
                          </Text>
                          <VStack align="stretch" gap={2}>
                            {periodStudents.map((student) => (
                              <Box
                                key={student.id}
                                background="gray.50"
                                padding={3}
                                borderRadius="md"
                              >
                                <Text fontWeight="semibold">
                                  {student.name}
                                </Text>
                                <Text fontSize="sm" color="gray.600">
                                  Support: {supportLabel(student.supportType)}
                                </Text>
                                {student.supportNotes && (
                                  <Text fontSize="sm" color="gray.600">
                                    Notes: {student.supportNotes}
                                  </Text>
                                )}
                                {student.additionalDetails && (
                                  <Text fontSize="sm" color="gray.600">
                                    Additional Details:{" "}
                                    {student.additionalDetails}
                                  </Text>
                                )}
                                <Button
                                  size="xs"
                                  colorScheme="blue"
                                  variant="ghost"
                                  mt={1}
                                  onClick={() => {
                                    setDay(reservationDate);
                                    editStudent(student);
                                    setShowReview(false);
                                    setShouldScrollToForm(true);
                                  }}
                                >
                                  Edit Student
                                </Button>
                              </Box>
                            ))}
                          </VStack>
                        </Box>
                      );
                    })}
                  </Box>
                );
              })}

              <Box background="blue.50" padding={4} borderRadius="md">
                <Text fontWeight="bold">
                  Total students across all dates: {totalDraftStudents}
                </Text>
                <Text fontSize="sm" color="gray.600" mt={1}>
                  Across {draftDates.length} dates.
                </Text>
              </Box>

              <Box borderWidth="1px" borderRadius="lg" padding={4}>
                <Text fontWeight="semibold" mb={2}>
                  Ready to submit?
                </Text>

                <Text fontSize="sm" color="gray.600" mb={3}>
                  Submitting will permanently save your new student
                  reservations.
                </Text>

                <Button
                  colorScheme="blue"
                  onClick={submitReservations}
                  loading={addStudentsMutation.isLoading}
                  loadingText="Submitting..."
                  disabled={addStudentsMutation.isLoading}
                >
                  Submit Reservations
                </Button>
              </Box>
            </>
          )}
        </VStack>
      </Container>
    );
  }

  return (
    <Container maxW="container.2xl" paddingX={{ base: 2, lg: 4 }}>
      <VStack align="stretch" gap={6}>
        <Box
          background="#17469E"
          color="white"
          borderRadius="2xl"
          padding={{ base: 6, md: 8 }}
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
            fontSize={{ base: "2xl", md: "3xl" }}
            marginBottom={3}
          >
            Room Reservations
          </Heading>

          <Text color="#E5EDFF" fontSize={{ base: "sm", md: "md" }}>
            Manage student reservations for the Learning Centre.
          </Text>
        </Box>
        {/* RESOURCE TEACHER VIEW SWITCH */}
        {currentUserQuery.data?.userRole === "ADMIN" && (
          <Box>
            <Heading fontSize="md" mb={2}>
              Reservation View
            </Heading>
            <HStack gap={3} flexWrap="wrap">
              <Button
                background={adminView === "mine" ? "#17469E" : "white"}
                color={adminView === "mine" ? "white" : "#17469E"}
                borderWidth="1px"
                borderColor="#17469E"
                _hover={{
                  background: adminView === "mine" ? "#123A83" : "#EAF1FF",
                }}
                onClick={() => setAdminView("mine")}
              >
                My Reservations
              </Button>

              <Button
                background={adminView === "all" ? "#17469E" : "white"}
                color={adminView === "all" ? "white" : "#17469E"}
                borderWidth="1px"
                borderColor="#17469E"
                _hover={{
                  background: adminView === "all" ? "#123A83" : "#EAF1FF",
                }}
                onClick={() => setAdminView("all")}
              >
                All Reservations
              </Button>
            </HStack>
          </Box>
        )}
        {/* CALENDAR AND STUDENT ENTRY WORKSPACE */}
        <Grid
          templateColumns={{
            base: "1fr",
            lg: "minmax(280px, 0.85fr) minmax(0, 1.15fr)",
          }}
          gap={5}
          alignItems="stretch"
        >
          {/* DATE SELECTOR */}
          <Box
            borderWidth="1px"
            borderRadius="lg"
            padding={4}
            background="white"
          >
            <Heading fontSize="lg" mb={3} color="#17469E" fontWeight="bold">
              Select a Date
            </Heading>

            <DayPicker
              mode="single"
              classNames={{
                day_button:
                  "outline-none focus:outline-none focus-visible:outline-none",
              }}
              month={calendarMonth}
              onMonthChange={setCalendarMonth}
              selected={day}
              onSelect={(newDay) => {
                if (newDay) {
                  resetForm();
                  setDay(newDay);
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
                  backgroundColor: "#DBEAFE",
                  color: "#17469E",
                  borderRadius: "8px",
                },
                today: {
                  outline: "2px solid #17469E",
                  outlineOffset: "-2px",
                  borderRadius: "8px",
                  fontWeight: "bold",
                },
                selected: {
                  backgroundColor: "#17469E",
                  color: "white",
                  borderRadius: "8px",
                },
              }}
            />

            <Box mt={3} padding={3} background="gray.50" borderRadius="md">
              <Text fontWeight="semibold">Currently viewing:</Text>
              <Text>{formatDate(day)}</Text>
            </Box>
          </Box>

          {/* ADD / EDIT STUDENTS */}
          <Box
            ref={formRef}
            borderWidth={editingStudentId !== null ? "2px" : "1px"}
            borderColor={editingStudentId !== null ? "blue.400" : "gray.200"}
            background={editingStudentId !== null ? "blue.50" : "transparent"}
            borderRadius="lg"
            padding={5}
          >
            <Heading fontSize="lg" mb={4} color="#17469E" fontWeight="bold">
              {editingStudentId !== null ? "Edit Student" : "Add Students"}
            </Heading>

            {editingStudentId !== null && (
              <Box background="blue.100" borderRadius="md" padding={3} mb={4}>
                <Text fontWeight="bold" color="blue.800">
                  EDITING STUDENT
                </Text>
                <Text fontSize="sm" color="blue.800" mt={1}>
                  You are editing {studentName}. Make your changes below.
                </Text>

                {currentUserQuery.data?.userRole === "ADMIN" && (
                  <Text
                    fontSize="sm"
                    color="blue.800"
                    mt={2}
                    fontWeight="semibold"
                  >
                    Reservation entered by:{" "}
                    {students.find((student) => student.id === editingStudentId)
                      ?.teacherName ?? "Unknown teacher"}
                  </Text>
                )}
              </Box>
            )}

            <VStack align="stretch" gap={3}>
              {editingStudentId !== null && (
                <Box>
                  <Text mb={1} fontWeight="semibold">
                    Reservation Date
                  </Text>
                  <Input
                    type="date"
                    value={editingDate}
                    onChange={(e) => setEditingDate(e.target.value)}
                  />
                  <Text fontSize="xs" color="gray.600" mt={1}>
                    Changing this date will move the student to the new day.
                  </Text>
                </Box>
              )}
              <Box>
                <Text mb={1} fontWeight="semibold">
                  Period
                </Text>
                <select
                  value={selectedPeriod}
                  onChange={(e) => setSelectedPeriod(e.target.value)}
                >
                  <option value="P1">Period 1</option>
                  <option value="P2">Period 2</option>
                  <option value="P3">Period 3</option>
                  <option value="P4">Period 4</option>
                </select>
              </Box>

              <Box>
                <Text mb={1} fontWeight="semibold">
                  Student Name
                </Text>
                <Input
                  background="white"
                  placeholder="Enter student name"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                />
              </Box>

              <Box>
                <Text mb={1} fontWeight="semibold">
                  Support Required
                </Text>
                <select
                  value={supportType}
                  onChange={(e) => setSupportType(e.target.value)}
                >
                  <option value="QUIET_WORKSPACE">Quiet Workspace</option>
                  <option value="ASSISTIVE_TECHNOLOGY">
                    Assistive Technology
                  </option>
                  <option value="INDIVIDUAL_SUPPORT">Individual Support</option>
                  <option value="SCRIBE">Scribe</option>
                  <option value="OTHER">Other</option>
                </select>
              </Box>

              {supportType === "OTHER" && (
                <Box>
                  <Text mb={1} fontWeight="semibold">
                    Other Support
                  </Text>
                  <Textarea
                    background="white"
                    placeholder="Explain the support required"
                    value={supportNotes}
                    onChange={(e) => setSupportNotes(e.target.value)}
                  />
                </Box>
              )}

              <Box>
                <Text mb={1} fontWeight="semibold">
                  Additional Details (Optional)
                </Text>
                <Textarea
                  background="white"
                  placeholder="Add any comments for the Resource Teacher"
                  value={additionalDetails}
                  onChange={(e) => setAdditionalDetails(e.target.value)}
                />
              </Box>

              {editingStudentId !== null ? (
                <HStack gap={3}>
                  <Button colorScheme="blue" flex="1" onClick={saveStudentEdit}>
                    Save Changes
                  </Button>

                  <Button
                    colorScheme="gray"
                    variant="outline"
                    flex="1"
                    onClick={resetForm}
                  >
                    Cancel Edit
                  </Button>
                </HStack>
              ) : (
                <Button
                  background="#17469E"
                  color="white"
                  _hover={{ background: "#123A83" }}
                  onClick={addStudent}
                >
                  + Add Student to Reservation
                </Button>
              )}
            </VStack>
          </Box>
        </Grid>
        {/* DAILY RESERVATIONS */}
        <Box borderWidth="1px" borderRadius="lg" padding={5}>
          <Box
            display="flex"
            justifyContent="space-between"
            alignItems="center"
            mb={2}
          >
            <Heading fontSize="lg">Daily Reservations</Heading>

            {students.some(
              (student) =>
                student.id.startsWith("draft-") &&
                student.teacherId === currentUserQuery.data?.id,
            ) && (
              <Text
                color="red.500"
                fontStyle="italic"
                fontWeight="semibold"
                fontSize="sm"
              >
                Unsaved changes
              </Text>
            )}
          </Box>
          <Text color="gray.500" mb={4}>
            Reservations prepared for {formatDate(day)}
          </Text>

          <Box
            display="grid"
            gridTemplateColumns={{
              base: "1fr",
              md: "repeat(2, 1fr)",
              xl: "repeat(4, 1fr)",
            }}
            gap={4}
          >
            {periodCounts.map((item) => {
              const periodStudents = students.filter(
                (student) => student.period === item.period,
              );

              const draftCount = periodStudents.filter((student) =>
                student.id.startsWith("draft-"),
              ).length;

              const totalCount = item.count + draftCount;

              const isAdmin = currentUserQuery.data?.userRole === "ADMIN";

              const visiblePeriodStudents =
                isAdmin && adminView === "mine"
                  ? periodStudents.filter(
                      (student) =>
                        student.teacherId === currentUserQuery.data?.id,
                    )
                  : periodStudents;

              const teacherGroups = Array.from(
                new Map(
                  visiblePeriodStudents.map((student) => [
                    student.teacherId,
                    {
                      teacherId: student.teacherId,
                      teacherName: student.teacherName,
                    },
                  ]),
                ).values(),
              );

              return (
                <Box
                  key={item.period}
                  borderWidth="1px"
                  borderRadius="md"
                  padding={4}
                >
                  <Heading fontSize="md" mb={2}>
                    {item.period}
                  </Heading>

                  <Text fontWeight="semibold">
                    {totalCount} / 15 spaces occupied
                  </Text>

                  <Text color="gray.500">
                    {15 - totalCount} spaces available
                  </Text>

                  <Box
                    mt={3}
                    height="10px"
                    background="gray.100"
                    borderRadius="full"
                    overflow="hidden"
                  >
                    <Box
                      height="100%"
                      width={`${Math.min((totalCount / 15) * 100, 100)}%`}
                      background="blue.400"
                      borderRadius="full"
                    />
                  </Box>

                  <Box mt={4}>
                    <Text fontWeight="semibold" mb={2}>
                      Reserved Students
                    </Text>

                    {periodStudents.length === 0 ? (
                      <Text fontSize="sm" color="gray.500">
                        No students added yet.
                      </Text>
                    ) : (
                      <VStack align="stretch" gap={2}>
                        {teacherGroups.map((teacher) => {
                          const teacherStudents = periodStudents.filter(
                            (student) =>
                              student.teacherId === teacher.teacherId,
                          );

                          const groupKey = `${dateKey}-${item.period}-${teacher.teacherId}`;

                          return (
                            <Box key={teacher.teacherId}>
                              {isAdmin && (
                                <Box
                                  as="button"
                                  width="100%"
                                  textAlign="left"
                                  padding={2}
                                  borderRadius="md"
                                  background="gray.50"
                                  onClick={() => toggleTeacherGroup(groupKey)}
                                >
                                  <HStack
                                    justify="space-between"
                                    align="center"
                                    width="100%"
                                  >
                                    <VStack align="start" gap={0}>
                                      <Text
                                        fontWeight="bold"
                                        fontSize="sm"
                                        color="blue.600"
                                      >
                                        {teacher.teacherName}
                                      </Text>
                                      <Text fontSize="xs" color="gray.500">
                                        {teacherStudents.length} students
                                      </Text>
                                    </VStack>

                                    <Text
                                      fontSize="xl"
                                      fontWeight="bold"
                                      color="#17469E"
                                      lineHeight="1"
                                      transform={
                                        expandedTeacherGroups.includes(groupKey)
                                          ? "rotate(90deg)"
                                          : "rotate(0deg)"
                                      }
                                      transition="transform 0.2s ease"
                                    >
                                      ›
                                    </Text>
                                  </HStack>
                                </Box>
                              )}

                              {(!isAdmin ||
                                expandedTeacherGroups.includes(groupKey)) && (
                                <VStack align="stretch" gap={1}>
                                  {teacherStudents.map((student) => (
                                    <Box
                                      key={student.id}
                                      borderWidth="1px"
                                      borderRadius="md"
                                      padding={1.5}
                                      background="white"
                                    >
                                      <Text fontWeight="semibold" fontSize="sm">
                                        {student.name}
                                      </Text>

                                      <Text fontSize="xs" color="gray.600">
                                        {supportLabel(student.supportType)}
                                      </Text>

                                      {student.supportNotes && (
                                        <Text fontSize="xs" color="gray.600">
                                          {student.supportNotes}
                                        </Text>
                                      )}

                                      {student.additionalDetails && (
                                        <Text fontSize="xs" color="gray.600">
                                          {student.additionalDetails}
                                        </Text>
                                      )}

                                      <HStack gap={1}>
                                        <Button
                                          size="xs"
                                          colorScheme="blue"
                                          variant="ghost"
                                          onClick={() => editStudent(student)}
                                        >
                                          Edit
                                        </Button>

                                        <Button
                                          size="xs"
                                          colorScheme="red"
                                          variant="ghost"
                                          onClick={() =>
                                            removeStudent(student.id)
                                          }
                                        >
                                          Remove
                                        </Button>
                                      </HStack>
                                    </Box>
                                  ))}

                                  {isAdmin && (
                                    <Button
                                      size="xs"
                                      color="red.600"
                                      variant="ghost"
                                      alignSelf="flex-start"
                                      onClick={() =>
                                        cancelTeacherReservation(
                                          teacher.teacherName,
                                          teacherStudents[0]?.reservationId ??
                                            "",
                                        )
                                      }
                                    >
                                      Cancel Entire Day
                                    </Button>
                                  )}
                                </VStack>
                              )}
                            </Box>
                          );
                        })}
                      </VStack>
                    )}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>

        {/* GO TO FINAL REVIEW */}
        <Box borderWidth="1px" borderRadius="lg" padding={4}>
          <Heading fontSize="lg" mb={2}>
            Ready for Final Review?
          </Heading>
          <Text color="gray.500" mb={3}>
            Review all students and support requirements across every date
            before submitting.
          </Text>
          <Button
            colorScheme="blue"
            onClick={() => setShowReview(true)}
            disabled={draftDates.length === 0}
          >
            Review All Reservations ({totalDraftStudents})
          </Button>
        </Box>
      </VStack>
    </Container>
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
export default RoomReservationsPage;
