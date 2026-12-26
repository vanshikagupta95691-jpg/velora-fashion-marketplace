import { z } from "zod";

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string()
    .min(8, "New password must contain at least 8 characters.")
    .refine(
      password => Buffer.byteLength(password, "utf8") <= 72,
      "Password must not exceed 72 bytes."
    )
}).strict().refine(
  data => data.currentPassword !== data.newPassword,
  {
    message: "New password must be different from the current password.",
    path: ["newPassword"]
  }
);
