import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { prisma } from "../prisma";
import { protectedProcedure, router } from "../trpc";

const reservationInput = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period: z.enum(["LUNCH", "AFTER_SCHOOL"]),
  reason: z.string().trim().min(1).max(500),
  gyms: z
    .array(z.number().int().min(1).max(4))
    .min(1)
    .max(4)
    .refine((gyms) => new Set(gyms).size === gyms.length, {
      message: "Each gym can only be selected once.",
    }),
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

const handleReservationError = (error: unknown): never => {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  ) {
    throw new TRPCError({
      code: "CONFLICT",
      message:
        "One or more selected gyms have just been reserved. Please review availability and try again.",
    });
  }

  throw error;
};

export const gymReservationRouter = router({
  getReservationsForDay: protectedProcedure
    .input(
      z.object({
        day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      }),
    )
    .query(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);
      const date = new Date(`${input.day}T00:00:00.000Z`);

      return prisma.gymReservation.findMany({
        where: {
          organizationId,
          date,
        },
        include: {
          teacher: {
            select: {
              id: true,
              name: true,
            },
          },
          gyms: {
            orderBy: {
              gymNumber: "asc",
            },
          },
        },
        orderBy: [{ period: "asc" }, { createdAt: "asc" }],
      });
    }),

  createReservation: protectedProcedure
    .input(reservationInput)
    .mutation(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);
      const date = new Date(`${input.day}T00:00:00.000Z`);

      try {
        return await prisma.$transaction(
          async (tx) => {
            return tx.gymReservation.create({
              data: {
                date,
                period: input.period,
                reason: input.reason,
                teacherId: ctx.user.id,
                organizationId,
                gyms: {
                  create: input.gyms.map((gymNumber) => ({
                    date,
                    period: input.period,
                    gymNumber,
                  })),
                },
              },
              include: {
                teacher: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
                gyms: true,
              },
            });
          },
          {
            isolationLevel: "Serializable",
          },
        );
      } catch (error) {
        handleReservationError(error);
      }
    }),

  updateReservation: protectedProcedure
    .input(
      reservationInput.extend({
        reservationId: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);
      const date = new Date(`${input.day}T00:00:00.000Z`);

      try {
        return await prisma.$transaction(
          async (tx) => {
            const reservation = await tx.gymReservation.findFirst({
              where: {
                id: input.reservationId,
                organizationId,
                teacherId: ctx.user.id,
              },
            });

            if (!reservation) {
              throw new TRPCError({
                code: "NOT_FOUND",
                message:
                  "Reservation not found or you do not have permission to edit it.",
              });
            }

            await tx.gymReservationSlot.deleteMany({
              where: {
                gymReservationId: reservation.id,
              },
            });

            return tx.gymReservation.update({
              where: {
                id: reservation.id,
              },
              data: {
                date,
                period: input.period,
                reason: input.reason,
                gyms: {
                  create: input.gyms.map((gymNumber) => ({
                    date,
                    period: input.period,
                    gymNumber,
                  })),
                },
              },
              include: {
                teacher: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
                gyms: true,
              },
            });
          },
          {
            isolationLevel: "Serializable",
          },
        );
      } catch (error) {
        handleReservationError(error);
      }
    }),

  deleteReservation: protectedProcedure
    .input(
      z.object({
        reservationId: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);

      const reservation = await prisma.gymReservation.findFirst({
        where: {
          id: input.reservationId,
          organizationId,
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

      await prisma.gymReservation.delete({
        where: {
          id: reservation.id,
        },
      });

      return { success: true };
    }),
});
