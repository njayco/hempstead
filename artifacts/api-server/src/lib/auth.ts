import type { Request, Response, NextFunction } from "express";
import { getAuth, clerkClient } from "@clerk/express";
import { eq } from "drizzle-orm";
import { db, usersTable, rewardActivitiesTable, type User } from "@workspace/db";

export interface AuthedRequest extends Request {
  appUser?: User;
}

export async function getOrCreateUser(req: Request): Promise<User | null> {
  const auth = getAuth(req);
  const clerkId = auth?.userId;
  if (!clerkId) return null;

  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.clerkId, clerkId));
  if (existing) return existing;

  let name = "Resident";
  let email = "";
  let avatarUrl: string | null = null;
  try {
    const cu = await clerkClient.users.getUser(clerkId);
    email = cu.emailAddresses?.[0]?.emailAddress ?? "";
    name =
      [cu.firstName, cu.lastName].filter(Boolean).join(" ") ||
      cu.username ||
      email ||
      "Resident";
    avatarUrl = cu.imageUrl ?? null;
  } catch {
    // Clerk profile lookup failed; fall back to defaults.
  }

  // Bootstrap: the first user to join becomes the platform admin.
  const [anyAdmin] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.role, "admin"))
    .limit(1);
  const role = anyAdmin ? "resident" : "admin";

  const [created] = await db
    .insert(usersTable)
    .values({ clerkId, name, email, avatarUrl, role, points: 100 })
    .returning();

  await db.insert(rewardActivitiesTable).values({
    userId: created.id,
    action: "Joined Hempstead.co",
    points: 100,
  });

  return created;
}

export async function requireUser(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const user = await getOrCreateUser(req);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  req.appUser = user;
  next();
}

export function requireRole(...roles: string[]) {
  return async (
    req: AuthedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const user = await getOrCreateUser(req);
    if (!user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    if (!roles.includes(user.role)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    req.appUser = user;
    next();
  };
}
