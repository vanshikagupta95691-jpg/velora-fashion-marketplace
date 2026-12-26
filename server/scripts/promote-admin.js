import { prisma } from "../src/config/prisma.js";

const email = process.argv[2]?.trim().toLowerCase();

if (!email) {
  console.error("Please provide an email address.");
  process.exitCode = 1;
} else {
  try {
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      console.error("No account found with this email.");
      process.exitCode = 1;
    } else {
      await prisma.user.update({
        where: { email },
        data: { role: "ADMIN" }
      });

      console.log("Administrator role assigned successfully.");
      console.log("Email:", user.email);
    }
  } catch (error) {
    console.error("Admin provisioning failed:", error.message);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
