import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth, { AuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";

import { MicrosoftEntraProvider } from "../../../next-auth-providers/MicrosoftEntraProvider";
import { prisma } from "../../../server/prisma";

const isGoogleAuthProviderConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
);

const googleProvider = GoogleProvider({
  clientId: process.env.GOOGLE_CLIENT_ID!,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
});

const isMicrosoftEntraProviderConfigured = Boolean(
  process.env.MICROSOFT_ENTRA_CLIENT_ID &&
    process.env.MICROSOFT_ENTRA_CLIENT_SECRET &&
    process.env.MICROSOFT_ENTRA_ISSUER,
);

const microsoftEntraProvider = MicrosoftEntraProvider({
  clientId: process.env.MICROSOFT_ENTRA_CLIENT_ID!,
  clientSecret: process.env.MICROSOFT_ENTRA_CLIENT_SECRET!,
  issuer: process.env.MICROSOFT_ENTRA_ISSUER!,
});

const adapter = PrismaAdapter(prisma);

export const nextAuthOptions: AuthOptions = {
  pages: {
    signIn: "/signin",
  },
  adapter,
  providers: [
    ...(isGoogleAuthProviderConfigured ? [googleProvider] : []),
    ...(isMicrosoftEntraProviderConfigured ? [microsoftEntraProvider] : []),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === "google") {
        const email = profile?.email;

        if (
          !email ||
          !email.toLowerCase().endsWith("@emsb.qc.ca") ||
          (profile as { email_verified?: boolean })?.email_verified !== true
        ) {
          return false;
        }
      }

      return true;
    },

    session: (props) => {
      return {
        ...props.session,
        user: {
          id: props.user.id,
          ...props.session.user,
        },
      };
    },
  },
};

export default NextAuth(nextAuthOptions);
