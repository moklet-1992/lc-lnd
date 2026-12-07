# Live Code Requirement — Campus Laundry

Build a small laundry API with NestJS, PostgreSQL, and Prisma. A student can register, log in, browse wash services, and create orders for themselves. A staff member manages services and updates order status.

Maximum score: **1500**.

The starter already provides `PrismaService`, `BcryptService`, `JwtStrategy`, `JwtAuthGuard`, and `RolesGuard`. Use them. The token payload is `{ sub: userId, role }`, and `req.user` is `{ userId, role }`.

Every route except register and login requires `Authorization: Bearer <token>`.

## Score summary

| Section | Points |
|---|---:|
| Database design | 250 |
| Authentication | 200 |
| Service endpoints | 350 |
| Order endpoints | 700 |
| **Total** | **1500** |

Difficulty bands:

| Band | Points per item | What it asks |
|---|---:|---|
| Easy | 40–60 | One model or one straight CRUD action |
| Medium | 70–100 | Validation, role check, or a single `where` / owner rule |
| Hard | 140–200 | Token ownership together with `include`, a filter, or several rules on one request |

Each checklist line is scored on its own. A missing line loses only that line’s points.

## Grade conversion

Raw points convert to a grade from 0 to 100. A raw score of 1000 becomes **85**. A raw score of 1500 becomes **100**. Round to the nearest integer.

```text
raw ≤ 1000    grade = raw × 0.085
raw > 1000    grade = 85 + (raw − 1000) × 0.03
```

1000 is everything except the three hard order routes (`POST /orders`, `GET /orders/me`, and `GET /orders`), which are the last 500 points and move the grade from 85 to 100.

| Raw | Grade |
|---:|---:|
| 250 | 21 |
| 450 | 38 |
| 800 | 68 |
| 900 | 77 |
| 1000 | 85 |
| 1100 | 88 |
| 1200 | 91 |
| 1340 | 95 |
| 1500 | 100 |

## Case rules

- Register always creates a `STUDENT`. The client cannot choose `STAFF`.
- A staff account already exists for testing: `staff@laundry.test` / `staff123`.
- The client never sends `userId` or `totalPrice`. The server sets `userId` from the token and computes `totalPrice`.
- `totalPrice = Math.round(weightKg * pricePerKg)` at the moment the order is created.
- Password is stored hashed and is never returned in any response.
- Cancel is allowed only for the order owner, and only while the status is `RECEIVED`.
- Staff moves an order to `WASHING` or `DONE`. Staff does not cancel through the status endpoint.

## Database design

PostgreSQL has three tables. One row in `users` can have many rows in `laundry_orders`. One row in `services` can have many rows in `laundry_orders`. Each order row stores one `user_id` and one `service_id`.

![Campus laundry database schema. users and services each relate to many laundry_orders.](docs/laundry-erd.png)

Database enums:

| Type | Allowed values |
|---|---|
| `user_role` | `STUDENT`, `STAFF` |
| `laundry_status` | `RECEIVED`, `WASHING`, `DONE`, `CANCELLED` |

Map this physical schema into Prisma. `users` becomes `User`, `services` becomes `Service`, and `laundry_orders` becomes `LaundryOrder`. Columns above become fields. `user_role` and `laundry_status` become Prisma enums.

### Schema checklist — 250 points

| Item | Difficulty | Points | Done when |
|---|---|---:|---|
| `Role` and `LaundryStatus` enums | Easy | 40 | Both enums exist with the values above |
| `User` | Medium | 60 | `id`, `name`, `email` unique, `password`, `role` default `STUDENT`, and `orders` relation |
| `Service` | Easy | 50 | `id`, `name`, `pricePerKg`, `isAvailable` default `true`, and `orders` relation |
| `LaundryOrder` | Medium | 100 | `userId` and `serviceId` foreign keys, both relations, `weightKg`, `totalPrice`, optional `note`, `status` default `RECEIVED`, `createdAt` default now |

## Authentication — 200 points

### `POST /auth/register` — Medium — 100

Body: `{ "name", "email", "password" }`.

| Check | Points |
|---|---:|
| Password is stored with bcrypt, not plain text | 40 |
| Duplicate email returns 409 | 20 |
| Role is always `STUDENT`, even if the body contains `role` | 20 |
| Response does not include `password` | 20 |

### `POST /auth/login` — Medium — 100

Body: `{ "email", "password" }`.

| Check | Points |
|---|---:|
| Unknown email or wrong password returns 401 | 30 |
| Password is checked with bcrypt compare | 30 |
| Response contains a JWT whose `sub` is the user id and whose `role` is the user role | 40 |

## Service endpoints — 350 points

`Service` is the plain CRUD example. Writes are staff-only. The list is the `where` example.

### `POST /services` — Medium — 80

Staff only. Body: `{ "name", "pricePerKg", "isAvailable"? }`.

| Check | Points |
|---|---:|
| Missing token returns 401, and a student token returns 403 | 30 |
| Creates a service with `name`, `pricePerKg`, and `isAvailable` | 30 |
| Rejects an empty name or a `pricePerKg` that is not an integer greater than 0 | 20 |

### `GET /services` — Medium — 100

Any logged-in user.

| Check | Points |
|---|---:|
| Returns the service list | 40 |
| `?available=true` returns only rows where `isAvailable` is true | 60 |

### `GET /services/:id` — Easy — 40

Any logged-in user.

| Check | Points |
|---|---:|
| Returns that service | 20 |
| Unknown id returns 404 | 20 |

### `PATCH /services/:id` — Medium — 70

Staff only. Body may include `name`, `pricePerKg`, and `isAvailable`.

| Check | Points |
|---|---:|
| Missing token returns 401, and a student token returns 403 | 30 |
| Updates only the fields that were sent, and unknown id returns 404 | 40 |

### `DELETE /services/:id` — Easy — 60

Staff only.

| Check | Points |
|---|---:|
| Missing token returns 401, and a student token returns 403 | 30 |
| Deletes the service, and unknown id returns 404 | 30 |

## Order endpoints — 700 points

`LaundryOrder` is the ownership example. `userId` always comes from the token. Related service data is loaded with `include`.

### `POST /orders` — Hard — 200

Any logged-in user. Body: `{ "serviceId", "weightKg", "note"? }`.

| Check | Points |
|---|---:|
| Missing token returns 401 | 20 |
| Saved `userId` is `req.user.userId`. A `userId` in the body is ignored | 50 |
| Unknown service returns 404. A service with `isAvailable: false` returns 400 | 40 |
| `weightKg` must be a number greater than 0, otherwise 400 | 30 |
| Saved `totalPrice` is `Math.round(weightKg * pricePerKg)`. A `totalPrice` in the body is ignored | 40 |
| Optional `note` is saved, and `status` starts as `RECEIVED` | 20 |

### `GET /orders/me` — Hard — 140

Any logged-in user. This is the “my data from the token” endpoint.

| Check | Points |
|---|---:|
| Missing token returns 401 | 20 |
| `where` keeps only orders whose `userId` equals `req.user.userId` | 70 |
| Each order `include`s its `service` | 50 |

### `GET /orders` — Hard — 160

Staff only. This combines a role check, a condition, and `include`.

| Check | Points |
|---|---:|
| Missing token returns 401, and a student token returns 403 | 40 |
| `?status=WASHING` (or any other `LaundryStatus`) returns only orders with that status. With no query, return every order | 50 |
| Each order `include`s `service` and `user`, and the user object contains only `id`, `name`, and `email` | 70 |

### `PATCH /orders/:id/cancel` — Medium — 100

Order owner only.

| Check | Points |
|---|---:|
| The order’s `userId` must equal `req.user.userId`, otherwise 403. Unknown id returns 404 | 50 |
| Status must still be `RECEIVED`, otherwise 400 | 30 |
| Sets `status` to `CANCELLED` | 20 |

### `PATCH /orders/:id/status` — Medium — 100

Staff only. Body: `{ "status": "WASHING" | "DONE" }`.

| Check | Points |
|---|---:|
| Missing token returns 401, and a student token returns 403 | 40 |
| Accepts only `WASHING` or `DONE`. Any other status, including `CANCELLED`, returns 400 | 30 |
| Updates that order, and unknown id returns 404 | 30 |
