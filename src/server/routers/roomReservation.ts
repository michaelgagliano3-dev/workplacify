import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { prisma } from "../prisma";
import { protectedProcedure, router } from "../trpc";

const studentSchema = z.object({
  name: z.string().trim().min(1),
  supportType: z.enum([
    "QUIET_WORKSPACE",
    "ASSISTIVE_TECHNOLOGY",
    "INDIVIDUAL_SUPPORT",
    "SCRIBE",
    "OTHER",
  ]),
  supportNotes: z.string().optional(),
  additionalDetails: z.string().optional(),
});

const requireOrganizationId = (
  organizationId: string | null | undefined,
): string => {
  if (!organizationId) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You must join an organization before making reservations.",
    });
  }

  return organizationId;
};

export const roomReservationRouter = router({
  getReservationsForDay: protectedProcedure
    .input(
      z.object({
        day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      }),
    )
    .query(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);
      const date = new Date(`${input.day}T00:00:00.000Z`);

      const reservations = await prisma.roomReservation.findMany({
        where: {
          organizationId: organizationId,
          date,
          ...(ctx.user.userRole === "ADMIN" ? {} : { teacherId: ctx.user.id }),
        },
        include: {
          teacher: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          periods: {
            include: {
              students: true,
            },
          },
        },
        orderBy: {
          teacher: {
            name: "asc",
          },
        },
      });

      return reservations;
    }),

  getReservationDatesForMonth: protectedProcedure
    .input(
      z.object({
        month: z.string().regex(/^\d{4}-\d{2}$/),
      }),
    )
    .query(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);

      const startDate = new Date(`${input.month}-01T00:00:00.000Z`);
      const endDate = new Date(
        Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth() + 1, 1),
      );

      const reservations = await prisma.roomReservation.findMany({
        where: {
          organizationId,
          date: {
            gte: startDate,
            lt: endDate,
          },
          ...(ctx.user.userRole === "ADMIN" ? {} : { teacherId: ctx.user.id }),
          periods: {
            some: {
              students: {
                some: {},
              },
            },
          },
        },
        select: {
          date: true,
        },
        distinct: ["date"],
        orderBy: {
          date: "asc",
        },
      });

      return reservations.map(({ date }) => date.toISOString().slice(0, 10));
    }),

  getPeriodCountsForDay: protectedProcedure
    .input(
      z.object({
        day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      }),
    )
    .query(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);
      const date = new Date(`${input.day}T00:00:00.000Z`);
      const periods = ["P1", "P2", "P3", "P4"] as const;

      const counts = await Promise.all(
        periods.map(async (period) => {
          const count = await prisma.reservedStudent.count({
            where: {
              periodReservation: {
                is: {
                  period,
                  reservation: {
                    is: {
                      date,
                      organizationId: organizationId,
                    },
                  },
                },
              },
            },
          });

          return {
            period,
            count,
            remaining: 15 - count,
          };
        }),
      );

      return counts;
    }),

  addStudents: protectedProcedure
    .input(
      z.object({
        day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        period: z.enum(["P1", "P2", "P3", "P4"]),
        students: z.array(studentSchema).min(1).max(15),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);
      const date = new Date(`${input.day}T00:00:00.000Z`);

      return prisma.$transaction(
        async (tx) => {
          let reservation = await tx.roomReservation.findUnique({
            where: {
              teacherId_date: {
                teacherId: ctx.user.id,
                date,
              },
            },
          });

          if (!reservation) {
            reservation = await tx.roomReservation.create({
              data: {
                date,
                teacherId: ctx.user.id,
                organizationId,
              },
            });
          }

          const existingCount = await tx.reservedStudent.count({
            where: {
              periodReservation: {
                is: {
                  period: input.period,
                  reservation: {
                    is: {
                      date,
                      organizationId,
                    },
                  },
                },
              },
            },
          });

          if (existingCount + input.students.length > 15) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "This period has reached its 15-student capacity.",
            });
          }

          let periodReservation = await tx.periodReservation.findUnique({
            where: {
              reservationId_period: {
                reservationId: reservation.id,
                period: input.period,
              },
            },
          });

          if (!periodReservation) {
            periodReservation = await tx.periodReservation.create({
              data: {
                reservationId: reservation.id,
                period: input.period,
              },
            });
          }

          await tx.reservedStudent.createMany({
            data: input.students.map((student) => ({
              name: student.name,
              supportType: student.supportType,
              supportNotes: student.supportNotes,
              additionalDetails: student.additionalDetails,
              periodReservationId: periodReservation.id,
            })),
          });

          return tx.periodReservation.findUnique({
            where: { id: periodReservation.id },
            include: { students: true },
          });
        },
        {
          isolationLevel: "Serializable",
        },
      );
    }),

  moveStudent: protectedProcedure
    .input(
      z.object({
        reservationId: z.string(),
        studentId: z.string(),
        destinationDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        destinationPeriod: z.enum(["P1", "P2", "P3", "P4"]),
        student: studentSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);
      const destinationDate = new Date(`${input.destinationDay}T00:00:00.000Z`);

      return prisma.$transaction(
        async (tx) => {
          const sourceReservation = await tx.roomReservation.findFirst({
            where: {
              id: input.reservationId,
              organizationId: organizationId,
              ...(ctx.user.userRole === "ADMIN"
                ? {}
                : { teacherId: ctx.user.id }),
            },
          });

          if (!sourceReservation) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Original reservation not found or access denied.",
            });
          }

          const student = await tx.reservedStudent.findFirst({
            where: {
              id: input.studentId,
              periodReservation: {
                is: {
                  reservationId: sourceReservation.id,
                },
              },
            },
            include: {
              periodReservation: true,
            },
          });

          if (!student) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Student not found in the original reservation.",
            });
          }

          // If the date and period are unchanged, simply update the student.
          if (
            sourceReservation.date.getTime() === destinationDate.getTime() &&
            student.periodReservation.period === input.destinationPeriod
          ) {
            await tx.reservedStudent.update({
              where: { id: student.id },
              data: {
                name: input.student.name,
                supportType: input.student.supportType,
                supportNotes: input.student.supportNotes,
                additionalDetails: input.student.additionalDetails,
              },
            });

            return {
              success: true,
              reservationId: sourceReservation.id,
            };
          }

          // Check school-wide capacity in the destination period.
          const destinationCount = await tx.reservedStudent.count({
            where: {
              periodReservation: {
                is: {
                  period: input.destinationPeriod,
                  reservation: {
                    is: {
                      organizationId: organizationId,
                      date: destinationDate,
                    },
                  },
                },
              },
            },
          });

          if (destinationCount >= 15) {
            throw new TRPCError({
              code: "CONFLICT",
              message: `There are no spaces available in ${input.destinationPeriod} on that date.`,
            });
          }

          // Preserve the original teacher's ownership.
          const destinationReservation =
            (await tx.roomReservation.findUnique({
              where: {
                teacherId_date: {
                  teacherId: sourceReservation.teacherId,
                  date: destinationDate,
                },
              },
            })) ??
            (await tx.roomReservation.create({
              data: {
                date: destinationDate,
                teacherId: sourceReservation.teacherId,
                organizationId: sourceReservation.organizationId,
              },
            }));

          const destinationPeriod =
            (await tx.periodReservation.findUnique({
              where: {
                reservationId_period: {
                  reservationId: destinationReservation.id,
                  period: input.destinationPeriod,
                },
              },
            })) ??
            (await tx.periodReservation.create({
              data: {
                reservationId: destinationReservation.id,
                period: input.destinationPeriod,
              },
            }));

          // Move the existing student record rather than creating a duplicate.
          await tx.reservedStudent.update({
            where: {
              id: student.id,
            },
            data: {
              periodReservationId: destinationPeriod.id,
              name: input.student.name,
              supportType: input.student.supportType,
              supportNotes: input.student.supportNotes,
              additionalDetails: input.student.additionalDetails,
            },
          });

          // Remove the old period if it is now empty.
          const remainingSourceStudents = await tx.reservedStudent.count({
            where: {
              periodReservationId: student.periodReservationId,
            },
          });

          if (remainingSourceStudents === 0) {
            await tx.periodReservation.delete({
              where: {
                id: student.periodReservationId,
              },
            });

            const remainingSourcePeriods = await tx.periodReservation.count({
              where: {
                reservationId: sourceReservation.id,
              },
            });

            if (remainingSourcePeriods === 0) {
              await tx.roomReservation.delete({
                where: {
                  id: sourceReservation.id,
                },
              });
            }
          }

          return {
            success: true,
            reservationId: destinationReservation.id,
          };
        },
        {
          isolationLevel: "Serializable",
        },
      );
    }),
  deleteStudent: protectedProcedure
    .input(
      z.object({
        studentId: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);
      const student = await prisma.reservedStudent.findFirst({
        where: {
          id: input.studentId,
          periodReservation: {
            is: {
              reservation: {
                is: {
                  organizationId: organizationId,
                  ...(ctx.user.userRole === "ADMIN"
                    ? {}
                    : { teacherId: ctx.user.id }),
                },
              },
            },
          },
        },
      });

      if (!student) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message:
            "Student not found or you do not have permission to delete this student.",
        });
      }

      await prisma.reservedStudent.delete({
        where: {
          id: student.id,
        },
      });

      return { success: true };
    }),
  deleteReservation: protectedProcedure
    .input(
      z.object({
        reservationId: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);
      const reservation = await prisma.roomReservation.findFirst({
        where: {
          id: input.reservationId,
          organizationId: organizationId,
          ...(ctx.user.userRole === "ADMIN" ? {} : { teacherId: ctx.user.id }),
        },
      });

      if (!reservation) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message:
            "Reservation not found or you do not have permission to delete it.",
        });
      }

      await prisma.roomReservation.delete({
        where: {
          id: reservation.id,
        },
      });

      return { success: true };
    }),
});
