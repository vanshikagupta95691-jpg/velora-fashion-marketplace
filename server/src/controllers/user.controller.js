import { prisma } from "../config/prisma.js";
import { updateProfileSchema } from "../validators/user.validator.js";

export const updateProfile = async (req, res, next) => {
  try {
    const result = updateProfileSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid profile information.",
        errors: result.error.flatten().fieldErrors
      });
    }

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: result.data,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true
      }
    });

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user
    });
  } catch (error) {
    return next(error);
  }
};
