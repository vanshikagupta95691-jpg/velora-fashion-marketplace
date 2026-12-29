import {
  addCartItemSchema,
  updateCartItemSchema
} from "../validators/cart-wishlist.validator.js";

import {
  getCart as getCartService,
  addCartItem as addCartItemService,
  updateCartItem as updateCartItemService,
  removeCartItem as removeCartItemService,
  clearCart as clearCartService,
  getWishlist as getWishlistService,
  addWishlistItem as addWishlistItemService,
  removeWishlistItem as removeWishlistItemService
} from "../services/cart-wishlist.service.js";

const sendValidationError = (res, result) =>
  res.status(400).json({
    success: false,
    message: "Invalid request details.",
    errors: result.error.issues.map(issue => ({
      field: issue.path.join("."),
      message: issue.message
    }))
  });

export const getCart = async (req, res, next) => {
  try {
    const cart = await getCartService(req.user.id);
    return res.status(200).json({ success: true, cart });
  } catch (error) {
    next(error);
  }
};

export const addCartItem = async (req, res, next) => {
  try {
    const validation = addCartItemSchema.safeParse(req.body);
    if (!validation.success) return sendValidationError(res, validation);

    const cart = await addCartItemService(req.user.id, validation.data);
    return res.status(200).json({
      success: true,
      message: "Item added to cart successfully.",
      cart
    });
  } catch (error) {
    next(error);
  }
};

export const updateCartItem = async (req, res, next) => {
  try {
    const validation = updateCartItemSchema.safeParse(req.body);
    if (!validation.success) return sendValidationError(res, validation);

    const cart = await updateCartItemService(
      req.user.id,
      req.params.itemId,
      validation.data
    );

    return res.status(200).json({
      success: true,
      message: "Cart item updated successfully.",
      cart
    });
  } catch (error) {
    next(error);
  }
};

export const removeCartItem = async (req, res, next) => {
  try {
    const cart = await removeCartItemService(req.user.id, req.params.itemId);
    return res.status(200).json({
      success: true,
      message: "Cart item removed successfully.",
      cart
    });
  } catch (error) {
    next(error);
  }
};

export const clearCart = async (req, res, next) => {
  try {
    const cart = await clearCartService(req.user.id);
    return res.status(200).json({
      success: true,
      message: "Cart cleared successfully.",
      cart
    });
  } catch (error) {
    next(error);
  }
};

export const getWishlist = async (req, res, next) => {
  try {
    const wishlist = await getWishlistService(req.user.id);
    return res.status(200).json({ success: true, wishlist });
  } catch (error) {
    next(error);
  }
};

export const addWishlistItem = async (req, res, next) => {
  try {
    const item = await addWishlistItemService(req.user.id, req.params.productId);
    return res.status(201).json({
      success: true,
      message: "Product added to wishlist successfully.",
      item
    });
  } catch (error) {
    next(error);
  }
};

export const removeWishlistItem = async (req, res, next) => {
  try {
    const result = await removeWishlistItemService(req.user.id, req.params.productId);
    return res.status(200).json({
      success: true,
      message: "Product removed from wishlist successfully.",
      ...result
    });
  } catch (error) {
    next(error);
  }
};
