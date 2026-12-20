import { auth, clerkClient } from "@clerk/nextjs/server";
import { db } from "~/server/db";

export const runtime = "edge";

export async function POST() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Signed out" }, { status: 401 });

  try {
    const client = await clerkClient();
    const [user, project] = await Promise.all([
      client.users.getUser(userId),
      db.project.findFirst({
        where: { userToProjects: { some: { userId } }, deletedAt: null },
        select: { id: true },
      }),
    ]);

    const emailAddress = user.primaryEmailAddress?.emailAddress ?? user.emailAddresses[0]?.emailAddress;
    if (emailAddress) {
      const profile = {
        imageUrl: user.imageUrl,
        firstName: user.firstName,
        lastName: user.lastName,
      };
      await db.user.upsert({
        where: { emailAddress },
        update: profile,
        create: {
          id: userId,
          emailAddress,
          ...profile,
          defaultChatProvider: "OPENAI",
          defaultChatModel: "gpt-4o",
          defaultEmbeddingProvider: "OPENAI",
        },
      });
    }

    return Response.json({ destination: project ? "/dashboard" : "/create" });
  } catch (error) {
    console.error("Account sync failed", error);
    return Response.json({ error: "Account sync failed" }, { status: 503 });
  }
}
