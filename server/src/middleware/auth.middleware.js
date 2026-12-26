import crypto from "node:crypto";
import { prisma } from "../config/prisma.js";

const COOKIE_NAME = "velora_session";

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

export const requireAuth = async (req, res, next) => {
  try {
    const token = req.cookies?.[COOKIE_NAME];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required."
      });
    }

    const session = await prisma.session.findUnique({
      where: {
        tokenHash: hashToken(token)
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
            isActive: true
          }
        }
      }
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      !session.user.isActive
    ) {
      return res.status(401).json({
        success: false,
        message: "Your session is invalid or expired. Please log in again."
      });
    }

    req.user = session.user;
    req.session = {
      id: session.id,
      expiresAt: session.expiresAt,
      csrfTokenHash: session.csrfTokenHash
    };

    return next();
  } catch (error) {
    return next(error);
  }
};

export const requireCsrf = (req, res, next) => {
  const csrfToken = req.get("X-CSRF-Token");

  if (
    typeof csrfToken !== "string" ||
    !/^[a-f0-9]{64}$/i.test(csrfToken)
  ) {
    return res.status(403).json({
      success: false,
      message: "A valid CSRF token is required."
    });
  }

  const receivedHash = Buffer.from(hashToken(csrfToken), "hex");
  const storedHash = Buffer.from(req.session.csrfTokenHash, "hex");

  if (
    receivedHash.length !== storedHash.length ||
    !crypto.timingSafeEqual(receivedHash, storedHash)
  ) {
    return res.status(403).json({
      success: false,
      message: "Invalid CSRF token."
    });
  }

  return next();
};

export const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "ADMIN") {
    return res.status(403).json({
      success: false,
      message: "Administrator access required."
    });
  }

  return next();
};
