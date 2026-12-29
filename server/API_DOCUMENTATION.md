# VÉLORA Backend API Documentation

## Project
VÉLORA — Redefine Your Wardrobe

Base URL: `http://localhost:5001/api`

Backend: Node.js, Express, Prisma and PostgreSQL.

## Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | /auth/register | Create account |
| POST | /auth/login | Login |
| POST | /auth/logout | Logout |

Login returns a `csrfToken` and sets an HTTP-only `velora_session` cookie.

Send the CSRF token in the `X-CSRF-Token` header for authenticated POST, PATCH and DELETE requests.

Registration does not automatically log the user in.

## User Account

| Method | Endpoint | Description |
|---|---|---|
| GET | /users/me | Get profile |
| PATCH | /users/me | Update profile |
| PATCH | /users/change-password | Change password |
| PATCH | /users/deactivate | Deactivate account |
| GET | /users/addresses | List addresses |
| POST | /users/addresses | Add address |
| PATCH | /users/addresses/:id | Update address |
| PATCH | /users/addresses/:id/default | Set default address |
| DELETE | /users/addresses/:id | Delete address |

## Categories

| Method | Endpoint | Access |
|---|---|---|
| GET | /categories | Public |
| GET | /categories/:identifier | Public |
| POST | /categories | Admin |
| PATCH | /categories/:id | Admin |
| DELETE | /categories/:id | Admin |

## Products

| Method | Endpoint | Access |
|---|---|---|
| GET | /products | Public |
| GET | /products/:identifier | Public |
| POST | /products | Admin |
| PATCH | /products/:id | Admin |
| DELETE | /products/:id | Admin |

Product types: NEW, THRIFT, RESALE and RENTAL.

Product filters include page, limit, type, categoryId, search and sort.

## Product Images and Variants

| Method | Endpoint | Access |
|---|---|---|
| POST | /products/:productId/images | Admin |
| DELETE | /products/:productId/images/:imageId | Admin |
| POST | /products/:productId/variants | Admin |
| PATCH | /products/:productId/variants/:variantId | Admin |
| DELETE | /products/:productId/variants/:variantId | Admin |

Image creation currently accepts image URLs. Cloudinary upload integration is not yet available.

## Inventory

| Method | Endpoint | Access |
|---|---|---|
| PATCH | /inventory/:productId/variants/:variantId/stock | Admin |

## Seller

| Method | Endpoint | Description |
|---|---|---|
| GET | /seller/products | View own listings |
| POST | /seller/products | Submit listing |
| PATCH | /seller/products/:id | Edit listing |
| DELETE | /seller/products/:id | Archive listing |

Seller listings require administrator approval.

## Cart

| Method | Endpoint | Description |
|---|---|---|
| GET | /cart | View cart |
| POST | /cart/items | Add item |
| PATCH | /cart/items/:itemId | Update item |
| DELETE | /cart/items/:itemId | Remove item |
| DELETE | /cart | Clear cart |

Rental cart items require start and end dates.

## Wishlist

| Method | Endpoint | Description |
|---|---|---|
| GET | /wishlist | View wishlist |
| POST | /wishlist/:productId | Add product |
| DELETE | /wishlist/:productId | Remove product |

## Orders

| Method | Endpoint | Description |
|---|---|---|
| POST | /orders | Create order |
| GET | /orders | List orders |
| GET | /orders/:id | Order details |
| PATCH | /orders/:id/cancel | Cancel order |

Order creation requires an addressId.

Unpaid orders older than 30 minutes are automatically expired. Non-rental stock is restored when applicable.

Rental bookings check overlapping booking dates and variant capacity.

## Demo Payments

VÉLORA uses simulated demo payments. No real money is collected.

| Method | Endpoint | Description |
|---|---|---|
| POST | /payments/demo/:orderId/create | Create demo payment |
| POST | /payments/demo/:orderId/complete | Simulate successful payment |
| POST | /payments/demo/:orderId/fail | Simulate failed payment |

Demo payment endpoints are disabled in production.

Legacy Razorpay endpoints exist but are not required for the demo workflow.

## Admin

| Method | Endpoint | Description |
|---|---|---|
| GET | /admin/me | Verify admin access |
| GET | /admin/products/pending | Pending listings |
| PATCH | /admin/products/:id/approve | Approve listing |
| PATCH | /admin/products/:id/reject | Reject listing |
| GET | /admin/orders | List all orders |
| GET | /admin/orders/:id | View order |
| PATCH | /admin/orders/:id/status | Update order status |

Admin order status updates support PROCESSING, SHIPPED and DELIVERED.

## Health Check

GET /health

Public backend health endpoint.

## HTTP Status Codes

| Status | Meaning |
|---|---|
| 200 | Success |
| 201 | Created |
| 400 | Invalid request |
| 401 | Authentication required |
| 403 | Permission or CSRF failure |
| 404 | Not found |
| 409 | Conflict |
| 500 | Server error |

## Frontend Integration

1. Configure the API base URL.
2. Enable credentials on browser requests.
3. Retain the CSRF token returned by login in application memory.
4. Send X-CSRF-Token on authenticated write requests.
5. Handle 401 responses by redirecting to login.
6. Never store passwords or session cookies in local storage.
7. Use demo payment endpoints for checkout testing.
8. Do not assume Cloudinary uploads, email notifications or password reset APIs are implemented.
