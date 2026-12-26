import bcrypt from "bcryptjs";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { changePasswordSchema } from "../validators/password.validator.js";

export const changePassword = async (req, res, next) => {
  try {
    const result = changePasswordSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid password information.",
        errors: result.error.flatten().fieldErrors
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { passwordHash: true }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found."
      });
    }

    const passwordMatches = await bcrypt.compare(
      result.data.currentPassword,
      user.passwordHash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect."
      });
    }

    const newPasswordHash = await bcrypt.hash(
      result.data.newPassword,
      12
    );

    await prisma.$transaction([
      prisma.user.update({
        where: { id: req.user.id },
        data: { passwordHash: newPasswordHash }
      }),
      prisma.session.updateMany({
        where: {
          userId: req.user.id,
          revokedAt: null
        },
        data: { revokedAt: new Date() }
      })
    ]);

    res.clearCookie("velora_session", {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/"
    });

    return res.status(200).json({
      success: true,
      message: "Password changed successfully. Please log in again."
    });
  } catch (error) {
    return next(error);
  }
};
