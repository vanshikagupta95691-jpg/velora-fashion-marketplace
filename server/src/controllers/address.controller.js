import { prisma } from "../config/prisma.js";
import {
  createAddressSchema,
  updateAddressSchema
} from "../validators/address.validator.js";

export const getAddresses = async (req, res, next) => {
  try {
    const addresses = await prisma.address.findMany({
      where: { userId: req.user.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }]
    });

    return res.status(200).json({ success: true, addresses });
  } catch (error) {
    return next(error);
  }
};

export const createAddress = async (req, res, next) => {
  try {
    const result = createAddressSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid address information.",
        errors: result.error.flatten().fieldErrors
      });
    }

    const address = await prisma.$transaction(async tx => {
      const count = await tx.address.count({
        where: { userId: req.user.id }
      });

      const makeDefault = result.data.isDefault || count === 0;

      if (makeDefault) {
        await tx.address.updateMany({
          where: { userId: req.user.id },
          data: { isDefault: false }
        });
      }

      return tx.address.create({
        data: {
          ...result.data,
          userId: req.user.id,
          isDefault: makeDefault
        }
      });
    });

    return res.status(201).json({
      success: true,
      message: "Address added successfully.",
      address
    });
  } catch (error) {
    return next(error);
  }
};

export const updateAddress = async (req, res, next) => {
  try {
    const result = updateAddressSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid address information.",
        errors: result.error.flatten().fieldErrors
      });
    }

    const existing = await prisma.address.findFirst({
      where: { id: req.params.id, userId: req.user.id }
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Address not found."
      });
    }

    const address = await prisma.$transaction(async tx => {
      if (result.data.isDefault === true) {
        await tx.address.updateMany({
          where: { userId: req.user.id },
          data: { isDefault: false }
        });
      }

      return tx.address.update({
        where: { id: existing.id },
        data: result.data
      });
    });

    return res.status(200).json({
      success: true,
      message: "Address updated successfully.",
      address
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteAddress = async (req, res, next) => {
  try {
    const existing = await prisma.address.findFirst({
      where: { id: req.params.id, userId: req.user.id }
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Address not found."
      });
    }

    await prisma.$transaction(async tx => {
      await tx.address.delete({ where: { id: existing.id } });

      if (existing.isDefault) {
        const nextAddress = await tx.address.findFirst({
          where: { userId: req.user.id },
          orderBy: { createdAt: "asc" }
        });

        if (nextAddress) {
          await tx.address.update({
            where: { id: nextAddress.id },
            data: { isDefault: true }
          });
        }
      }
    });

    return res.status(200).json({
      success: true,
      message: "Address deleted successfully."
    });
  } catch (error) {
    return next(error);
  }
};

export const setDefaultAddress = async (req, res, next) => {
  try {
    const existing = await prisma.address.findFirst({
      where: { id: req.params.id, userId: req.user.id }
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Address not found."
      });
    }

    const address = await prisma.$transaction(async tx => {
      await tx.address.updateMany({
        where: { userId: req.user.id },
        data: { isDefault: false }
      });

      return tx.address.update({
        where: { id: existing.id },
        data: { isDefault: true }
      });
    });

    return res.status(200).json({
      success: true,
      message: "Default address updated successfully.",
      address
    });
  } catch (error) {
    return next(error);
  }
};
