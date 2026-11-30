# StockFlow Security

[English](security.en.md) | [Português (Brasil)](security.md)

## Authentication and sessions

- Login uses email and password; email addresses are normalized to lowercase.
- Passwords are stored with Argon2id using a random 16-byte salt, 64 MiB of memory, three iterations, and parallelism 1.
- Derived values are compared with `timingSafeEqual`.
- Sessions are persisted in PostgreSQL; only the SHA-256 hash of the token is stored.
- Session tokens are generated with 32 cryptographically random bytes.
- Cookies use `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` in production.
- Default expiration is 24 hours, configurable through `SESSION_TTL_HOURS` (maximum 720 hours).
- Expired or revoked sessions, and sessions associated with inactive users, are rejected.

## HTTP protections

- Product, category, supplier, dashboard, stock-movement, user, and report routes require an authenticated session.
- State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) require an `Origin` or `Referer` matching an origin listed in `CORS_ORIGINS`.
- Login is limited to five attempts per IP address within a 15-minute window. Exceeding the limit returns HTTP 429 and `Retry-After`. The in-memory registry is limited to 10,000 clients; when the limit is reached, the oldest entry is removed.
- The session cookie is not accessible to JavaScript.

## First administrator

The first administrator is created only through the explicit `npm run auth:bootstrap` script, using values supplied through environment variables. The password must contain 12–128 characters. The operation uses a PostgreSQL transaction and advisory lock and does not create another administrator if one already exists. There is no public administrator-creation route.

## Limitations and operational precautions

- The login rate limiter uses process memory. In a multi-instance deployment, replace it with shared storage (for example, Redis) so that the limit is global.
- The backend requires Node.js 24.12.0 or later because it uses the native asynchronous Argon2 API from `node:crypto`.
- Configure `CORS_ORIGINS` with the application's real origins; do not use wildcards with cookies.
- Never commit `.env` files, credentials, tokens, or database dumps.
- Apply migrations only after backing up and verifying the target database.
- Role-based authorization is enforced in the backend: only `ADMIN` can manage users; `ADMIN` and `MANAGER` can create, update, and deactivate products, categories, and suppliers; only `ADMIN` and `MANAGER` can access reports. Stock-movement routes require authentication without an additional role restriction.
