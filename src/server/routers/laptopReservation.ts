import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { prisma } from "../prisma";
import { protectedProcedure, router } from "../trpc";

const requireOrganizationId = (
  organizationId: string | null | undefined,
): string => {
  if (!organizationId) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message:
        "You must join an organization before using laptop reservations.",
    });
  }

  return organizationId;
};

const requireAdmin = (userRole: string): void => {
  if (userRole !== "ADMIN") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Only Resource Teachers can manage laptop inventory.",
    });
  }
};

export const laptopReservationRouter = router({
  getInventory: protectedProcedure.query(async ({ ctx }) => {
    const organizationId = requireOrganizationId(ctx.user.organizationId);

    return prisma.laptopAsset.findMany({
      where: {
        organizationId,
        status: {
          not: "RETIRED",
        },
      },
      orderBy: {
        assetNumber: "asc",
      },
    });
  }),

  getOpenIssueReports: protectedProcedure.query(async ({ ctx }) => {
    requireAdmin(ctx.user.userRole);

    const organizationId = requireOrganizationId(ctx.user.organizationId);

    return prisma.laptopIssueReport.findMany({
      where: {
        organizationId,
        status: "OPEN",
      },
      include: {
        asset: {
          select: {
            assetNumber: true,
            lastAssignedStudent: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }),

  addInventory: protectedProcedure
    .input(
      z.object({
        quantity: z.number().int().min(1).max(100),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user.userRole);

      const organizationId = requireOrganizationId(ctx.user.organizationId);

      const retiredAssets = await prisma.laptopAsset.findMany({
        where: {
          organizationId,
          status: "RETIRED",
        },
        orderBy: {
          assetNumber: "asc",
        },
        select: {
          assetNumber: true,
        },
      });

      const reusableNumbers = [
        ...new Set(retiredAssets.map((asset) => asset.assetNumber)),
      ].slice(0, input.quantity);

      const lastAsset = await prisma.laptopAsset.findFirst({
        where: { organizationId },
        orderBy: { assetNumber: "desc" },
        select: { assetNumber: true },
      });

      const newNumbersNeeded = input.quantity - reusableNumbers.length;
      const firstNewNumber = (lastAsset?.assetNumber ?? 0) + 1;

      const newNumbers = Array.from(
        { length: newNumbersNeeded },
        (_, index) => firstNewNumber + index,
      );

      const assetNumbers = [...reusableNumbers, ...newNumbers];

      await prisma.laptopAsset.createMany({
        data: assetNumbers.map((assetNumber) => ({
          organizationId,
          assetNumber,
        })),
      });

      return {
        added: input.quantity,
        assetNumbers,
      };
    }),

  getAvailability: protectedProcedure
    .input(
      z.object({
        day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        period: z.enum(["P1", "P2", "P3", "LUNCH", "P4"]),
      }),
    )
    .query(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);
      const date = new Date(`${input.day}T00:00:00.000Z`);

      const [total, reserved] = await Promise.all([
        prisma.laptopAsset.count({
          where: {
            organizationId,
            status: "ACTIVE",
          },
        }),
        prisma.laptopReservation.aggregate({
          where: {
            organizationId,
            date,
            period: input.period,
          },
          _sum: {
            quantity: true,
          },
        }),
      ]);

      const reservedCount = reserved._sum.quantity ?? 0;

      return {
        total,
        reserved: reservedCount,
        available: Math.max(0, total - reservedCount),
      };
    }),
  getInventoryForPeriod: protectedProcedure
    .input(
      z.object({
        day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        period: z.enum(["P1", "P2", "P3", "LUNCH", "P4"]),
      }),
    )
    .query(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);
      const date = new Date(`${input.day}T00:00:00.000Z`);

      const assets = await prisma.laptopAsset.findMany({
        where: {
          organizationId,
          status: { not: "RETIRED" },
        },
        include: {
          assignments: {
            where: {
              date,
              period: input.period,
            },
            include: {
              reservation: {
                select: {
                  teacherId: true,
                },
              },
            },
          },
        },
        orderBy: {
          assetNumber: "asc",
        },
      });

      return assets.map((asset) => ({
        id: asset.id,
        assetNumber: asset.assetNumber,
        status: asset.status,
        assignment: asset.assignments[0]
          ? {
              id: asset.assignments[0].id,
              studentName:
                ctx.user.userRole === "ADMIN" ||
                asset.assignments[0].reservation?.teacherId === ctx.user.id
                  ? asset.assignments[0].studentName
                  : null,
            }
          : null,
      }));
    }),

  getReservationsForDay: protectedProcedure
    .input(
      z.object({
        day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      }),
    )
    .query(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);
      const date = new Date(`${input.day}T00:00:00.000Z`);

      return prisma.laptopReservation.findMany({
        where: {
          organizationId,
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
          assignments: {
            include: {
              asset: true,
            },
          },
        },
        orderBy: [{ period: "asc" }, { teacher: { name: "asc" } }],
      });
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

      const reservations = await prisma.laptopReservation.findMany({
        where: {
          organizationId,
          date: {
            gte: startDate,
            lt: endDate,
          },
          ...(ctx.user.userRole === "ADMIN" ? {} : { teacherId: ctx.user.id }),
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
  createReservation: protectedProcedure
    .input(
      z.object({
        day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        period: z.enum(["P1", "P2", "P3", "LUNCH", "P4"]),
        roomNumber: z.string().trim().min(1),
        quantity: z.number().int().min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);
      const date = new Date(`${input.day}T00:00:00.000Z`);

      return prisma.$transaction(
        async (tx) => {
          const total = await tx.laptopAsset.count({
            where: {
              organizationId,
              status: "ACTIVE",
            },
          });

          const existing = await tx.laptopReservation.aggregate({
            where: {
              organizationId,
              date,
              period: input.period,
            },
            _sum: {
              quantity: true,
            },
          });

          const alreadyReserved = existing._sum.quantity ?? 0;
          const available = total - alreadyReserved;

          if (input.quantity > available) {
            throw new TRPCError({
              code: "CONFLICT",
              message: `Only ${Math.max(0, available)} laptops are available for ${input.period} on that date.`,
            });
          }

          return tx.laptopReservation.create({
            data: {
              date,
              period: input.period,
              roomNumber: input.roomNumber,
              quantity: input.quantity,
              teacherId: ctx.user.id,
              organizationId,
            },
          });
        },
        {
          isolationLevel: "Serializable",
        },
      );
    }),

  updateReservation: protectedProcedure
    .input(
      z.object({
        reservationId: z.string(),
        period: z.enum(["P1", "P2", "P3", "LUNCH", "P4"]),
        quantity: z.number().int().min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);

      return prisma.$transaction(
        async (tx) => {
          const reservation = await tx.laptopReservation.findFirst({
            where: {
              id: input.reservationId,
              organizationId,
              teacherId: ctx.user.id,
            },
          });

          if (!reservation) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Reservation not found.",
            });
          }

          const assignmentCount = await tx.laptopAssignment.count({
            where: {
              reservationId: reservation.id,
            },
          });

          if (input.period !== reservation.period && assignmentCount > 0) {
            throw new TRPCError({
              code: "CONFLICT",
              message:
                "You cannot change the period after laptops have been assigned.",
            });
          }

          if (input.quantity < assignmentCount) {
            throw new TRPCError({
              code: "CONFLICT",
              message: `You already have ${assignmentCount} assigned laptops.`,
            });
          }

          const total = await tx.laptopAsset.count({
            where: {
              organizationId,
              status: "ACTIVE",
            },
          });

          const existing = await tx.laptopReservation.aggregate({
            where: {
              organizationId,
              date: reservation.date,
              period: input.period,
              id: { not: reservation.id },
            },
            _sum: {
              quantity: true,
            },
          });

          const alreadyReserved = existing._sum.quantity ?? 0;
          const available = total - alreadyReserved;

          if (input.quantity > available) {
            throw new TRPCError({
              code: "CONFLICT",
              message: `Only ${Math.max(0, available)} laptops are available for this period.`,
            });
          }

          return tx.laptopReservation.update({
            where: {
              id: reservation.id,
            },
            data: {
              period: input.period,
              quantity: input.quantity,
            },
          });
        },
        {
          isolationLevel: "Serializable",
        },
      );
    }),

  cancelReservation: protectedProcedure
    .input(
      z.object({
        reservationId: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);

      const reservation = await prisma.laptopReservation.findFirst({
        where: {
          id: input.reservationId,
          organizationId,
          teacherId: ctx.user.id,
        },
      });

      if (!reservation) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Reservation not found.",
        });
      }

      const assignmentCount = await prisma.laptopAssignment.count({
        where: {
          reservationId: reservation.id,
        },
      });

      if (assignmentCount > 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message:
            "Please make all assigned laptops available before cancelling this reservation.",
        });
      }

      return prisma.laptopReservation.delete({
        where: {
          id: reservation.id,
        },
      });
    }),

  assignLaptop: protectedProcedure
    .input(
      z.object({
        reservationId: z.string().optional(),
        assetId: z.string(),
        day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        period: z.enum(["P1", "P2", "P3", "LUNCH", "P4"]),
        studentName: z.string().trim().min(1).max(100),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);
      const date = new Date(`${input.day}T00:00:00.000Z`);
      const isAdmin = ctx.user.userRole === "ADMIN";

      return prisma.$transaction(
        async (tx) => {
          let reservation = null;

          if (input.reservationId) {
            reservation = await tx.laptopReservation.findFirst({
              where: {
                id: input.reservationId,
                organizationId,
                date,
                period: input.period,
                ...(isAdmin ? {} : { teacherId: ctx.user.id }),
              },
            });
          }

          if (!isAdmin && !reservation) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message:
                "You need your own reservation for this date and period.",
            });
          }

          const asset = await tx.laptopAsset.findFirst({
            where: {
              id: input.assetId,
              organizationId,
              status: "ACTIVE",
            },
          });

          if (!asset) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "This laptop is not available.",
            });
          }

          const existingAssignment = await tx.laptopAssignment.findFirst({
            where: {
              assetId: asset.id,
              date,
              period: input.period,
            },
          });

          if (existingAssignment) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "This laptop has already been assigned for this period.",
            });
          }

          if (reservation) {
            const assignmentCount = await tx.laptopAssignment.count({
              where: {
                reservationId: reservation.id,
              },
            });

            if (assignmentCount >= reservation.quantity) {
              throw new TRPCError({
                code: "CONFLICT",
                message: "You have already assigned all your reserved laptops.",
              });
            }
          }

          await tx.laptopAsset.update({
            where: {
              id: asset.id,
            },
            data: {
              lastAssignedStudent: input.studentName,
            },
          });

          return tx.laptopAssignment.create({
            data: {
              reservationId: reservation?.id ?? null,
              assetId: asset.id,
              date,
              period: input.period,
              studentName: input.studentName,
            },
          });
        },
        { isolationLevel: "Serializable" },
      );
    }),

  returnLaptop: protectedProcedure
    .input(
      z.object({
        assignmentId: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);
      const isAdmin = ctx.user.userRole === "ADMIN";

      const assignment = await prisma.laptopAssignment.findFirst({
        where: {
          id: input.assignmentId,
          asset: {
            organizationId,
          },
        },
        include: {
          reservation: true,
        },
      });

      if (!assignment) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Laptop assignment not found.",
        });
      }

      if (
        !isAdmin &&
        (!assignment.reservation ||
          assignment.reservation.teacherId !== ctx.user.id)
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message:
            "You can only return laptops assigned through your own reservations.",
        });
      }

      await prisma.laptopAssignment.delete({
        where: {
          id: assignment.id,
        },
      });

      return { success: true };
    }),

  reportLaptopIssue: protectedProcedure
    .input(
      z.object({
        assetId: z.string(),
        description: z.string().trim().min(5).max(1000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = requireOrganizationId(ctx.user.organizationId);

      return prisma.$transaction(async (tx) => {
        const asset = await tx.laptopAsset.findFirst({
          where: {
            id: input.assetId,
            organizationId,
            status: "ACTIVE",
          },
        });

        if (!asset) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message:
              "This laptop is not currently available for issue reporting.",
          });
        }

        const issue = await tx.laptopIssueReport.create({
          data: {
            description: input.description,
            assetId: asset.id,
            reporterId: ctx.user.id,
            organizationId,
          },
        });

        await tx.laptopAsset.update({
          where: { id: asset.id },
          data: { status: "OUT_FOR_REPAIR" },
        });

        return issue;
      });
    }),

  updateAssetStatus: protectedProcedure
    .input(
      z.object({
        assetId: z.string(),
        status: z.enum(["ACTIVE", "OUT_FOR_REPAIR", "RETIRED"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user.userRole);

      const organizationId = requireOrganizationId(ctx.user.organizationId);

      return prisma.$transaction(async (tx) => {
        const asset = await tx.laptopAsset.findFirst({
          where: {
            id: input.assetId,
            organizationId,
          },
        });

        if (!asset) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Laptop not found.",
          });
        }

        const updatedAsset = await tx.laptopAsset.update({
          where: { id: asset.id },
          data: { status: input.status },
        });

        if (input.status === "ACTIVE") {
          await tx.laptopAssignment.deleteMany({
            where: {
              assetId: asset.id,
            },
          });

          await tx.laptopIssueReport.updateMany({
            where: {
              assetId: asset.id,
              organizationId,
              status: "OPEN",
            },
            data: { status: "RESOLVED" },
          });
        }

        return updatedAsset;
      });
    }),
});
