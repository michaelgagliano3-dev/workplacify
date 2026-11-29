/**
 * This is your entry point to setup the root configuration for this tRPC-backend.
 */
import { TRPCError, initTRPC } from "@trpc/server";

import { transformer } from "../utils/transformer";
import { Context } from "./context";
import { prisma } from "./prisma";

const t = initTRPC.context<Context>().create({
  transformer,
  errorFormatter({ shape }) {
    return shape;
  },
});

export const router = t.router;

export const publicProcedure = t.procedure;

export const middleware = t.middleware;

/**
 * Requires a signed-in user and loads their database record.
 */
const isAuthenticated = middleware(async ({ ctx, next }) => {
  const userId = ctx.session?.user?.id;

  if (!userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be signed in.",
    });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { organization: true },
  });

  if (!user || !user.organizationId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Your account is not associated with a school.",
    });
  }

  return next({
    ctx: {
      ...ctx,
      user,
    },
  });
});

export const protectedProcedure = t.procedure.use(isAuthenticated);

export const mergeRouters = t.mergeRouters;
