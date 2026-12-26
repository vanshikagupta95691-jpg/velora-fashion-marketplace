import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import {
  registerSchema,
  loginSchema
} from "../validators/auth.validator.js";

const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000;
const COOKIE_NAME = "velora_session";

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/"
};

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

export const register = async (req, res, next) => {
  try {
    const validation = registerSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration details.",
        errors: validation.error.flatten().fieldErrors
      });
    }

    const { firstName, lastName, email, password } = validation.data;
    const normalizedEmail = email.toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail }
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists."
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        firstName,
        lastName: lastName || null,
        email: normalizedEmail,
        passwordHash
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        createdAt: true
      }
    });

    return res.status(201).json({
      success: true,
      message: "Your VÉLORA account has been created successfully.",
      user
    });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists."
      });
    }

    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const validation = loginSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email and password."
      });
    }

    const { email, password } = validation.data;

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    });

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);
    const csrfToken = crypto.randomBytes(32).toString("hex");
    const csrfTokenHash = hashToken(csrfToken);
    const expiresAt = new Date(Date.now() + SESSION_DURATION);

    await prisma.session.create({
      data: {
        tokenHash,
        csrfTokenHash,
        userId: user.id,
        expiresAt,
        userAgent: req.get("user-agent")?.slice(0, 500) || null,
        ipAddress: req.ip || null
      }
    });

    res.cookie(COOKIE_NAME, token, {
      ...cookieOptions,
      maxAge: SESSION_DURATION
    });

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      csrfToken,
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    const token = req.cookies?.[COOKIE_NAME];

    if (token) {
      await prisma.session.updateMany({
        where: {
          tokenHash: hashToken(token),
          revokedAt: null
        },
        data: {
          revokedAt: new Date()
        }
      });
    }

    res.clearCookie(COOKIE_NAME, cookieOptions);

    return res.status(200).json({
      success: true,
      message: "Logout successful."
    });
  } catch (error) {
    return next(error);
  }
};
