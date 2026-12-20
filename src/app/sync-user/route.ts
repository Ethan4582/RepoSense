export const runtime = 'edge';
import { auth, clerkClient } from "@clerk/nextjs/server";
import { db } from "~/server/db";

function redirectTo(destination: "/sign-in" | "/create" | "/dashboard") {
  return new Response(null, {
    status: 307,
    headers: { Location: destination, "Cache-Control": "private, no-store" },
  });
}

export async function GET() {
  const { userId } = await auth();
  if (!userId) return redirectTo("/sign-in");

  let destination: "/create" | "/dashboard" = "/dashboard";
  try {
    const client = (await clerkClient()) as unknown as {
      users: {
        getUser: (id: string) => Promise<{
          id: string;
          emailAddresses: Array<{ emailAddress?: string | null }>;
          imageUrl: string;
          firstName: string | null;
          lastName: string | null;
        }>;
      };
    };

    const user = await client.users.getUser(userId);
    const email = user.emailAddresses[0]?.emailAddress;

    if (email) {
      await db.user.upsert({
        where: {
          emailAddress: email,
        },
        update: {
          imageUrl: user.imageUrl,
          firstName: user.firstName,
          lastName: user.lastName,
        },
        create: {
          id: user.id,
          emailAddress: email,
          imageUrl: user.imageUrl,
          firstName: user.firstName,
          lastName: user.lastName,
          defaultChatProvider: "OPENAI",
          defaultChatModel: "gpt-4o",
          defaultEmbeddingProvider: "OPENAI",
        },
      });
    }

    const projectCount = await db.project.count({
      where: {
        userToProjects: { some: { userId: user.id } },
        deletedAt: null,
      },
    });

    if (projectCount === 0) destination = "/create";
  } catch (err) {
    console.error("Sync user error:", err);
  }

  return redirectTo(destination);
}
