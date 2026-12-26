import bcrypt from "bcryptjs";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { deactivateAccountSchema } from "../validators/account.validator.js";

export const deactivateAccount = async (req, res, next) => {
  try {
    const result = deactivateAccountSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid account information.",
        errors: result.error.flatten().fieldErrors
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        passwordHash: true,
        isActive: true
      }
    });

    if (!user || !user.isActive) {
      return res.status(404).json({
        success: false,
        message: "Active user account not found."
      });
    }

    const passwordMatches = await bcrypt.compare(
      result.data.password,
      user.passwordHash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Password is incorrect."
      });
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: req.user.id },
        data: { isActive: false }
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
      message: "Account deactivated successfully."
    });
  } catch (error) {
    return next(error);
  }
};
