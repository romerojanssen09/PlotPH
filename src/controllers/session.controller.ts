import "server-only";
import { auth } from "@/lib/auth";
import { getUserProfile, upsertUserProfile } from "@/models/user.model";

export interface SessionContext {
  userId: string;
  email: string;
  displayName: string;
  phoneNumber: string | null;
  role: "user" | "admin";
}

export async function getSessionContext(): Promise<SessionContext | null> {
  const { data } = await auth.getSession();
  const user = data?.user;
  if (!user) return null;

  let profile = await getUserProfile(user.id);
  if (!profile) {
    profile = await upsertUserProfile({
      userId: user.id,
      email: user.email,
      displayName: user.name || user.email.split("@")[0] || "Land Member",
      role: "user",
    });
  }

  return {
    userId: user.id,
    email: profile.email,
    displayName: profile.displayName,
    phoneNumber: profile.phoneNumber ?? null,
    role: profile.role,
  };
}

export async function requireUser(): Promise<SessionContext> {
  const ctx = await getSessionContext();
  if (!ctx) {
    throw new Error("UNAUTHORIZED");
  }
  return ctx;
}

export async function requireAdmin(): Promise<SessionContext> {
  const ctx = await requireUser();
  if (ctx.role !== "admin") {
    throw new Error("FORBIDDEN");
  }
  return ctx;
}
