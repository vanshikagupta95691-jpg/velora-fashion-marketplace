import { prisma } from "../src/config/prisma.js";

const email = process.argv[2]?.trim().toLowerCase();

try {
  if (!email) {
    throw new Error("Please provide an email address.");
  }

  const user = await prisma.user.findUnique({
    where: { email }
  });

  if (!user) {
    throw new Error("User not found.");
  }

  const result = await prisma.session.updateMany({
    where: {
      userId: user.id,
      revokedAt: null
    },
    data: {
      revokedAt: new Date()
    }
  });

  console.log(`Revoked ${result.count} active session(s).`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
