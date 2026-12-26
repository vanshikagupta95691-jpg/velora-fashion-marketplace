import bcrypt from "bcryptjs";
import { prisma } from "../src/config/prisma.js";

const email = process.argv[2]?.trim().toLowerCase();
const password = process.env.VELORA_RESET_PASSWORD;

try {
  if (!email) throw new Error("Email is required.");
  if (!password || password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("Password must be 8–72 bytes.");
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error("Test account not found.");

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash }
    }),
    prisma.session.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() }
    })
  ]);

  console.log("Test password reset successfully.");
  console.log("All previous sessions revoked.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
