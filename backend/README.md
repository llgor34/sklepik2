# BreakPoint backend

Spring Boot, Java 25. Run the commands in `backend/`.

## Build

    ./mvnw verify        (Windows: mvnw.cmd verify)

`verify` also checks formatting (Spotless) and size limits (Checkstyle). `./mvnw spotless:apply`
fixes formatting. Tests that use Testcontainers need Docker.

## Run

Start the database ([dev environment](../docs/areas/dev-environment.md)), set the variables, then:

    ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev

The application does not read `db/.env` by itself.

## Profiles

None is active by default. Choose `dev`, `test` or `prod` with `SPRING_PROFILES_ACTIVE`.
Without one, the shared settings apply, which are as strict as `prod`.
Only `dev` allows CORS from `http://localhost:4200`.

With `dev`, an empty product table is filled with the sample products (`SampleProductSeeder`).

## Variables

| Name | `dev` | otherwise |
|---|---|---|
| `MARIADB_HOST` | optional (`localhost`) | required |
| `MARIADB_PORT` | optional (`3306`) | required |
| `MARIADB_DATABASE` | optional (`breakpoint`) | required |
| `MARIADB_USER` | optional (`breakpoint`) | required |
| `MARIADB_PASSWORD` | required | required |
| `BREAKPOINT_JWT_KEY` | required | required |
| `BREAKPOINT_ADMIN_USERNAME` | first start only | first start only |
| `BREAKPOINT_ADMIN_PASSWORD` | first start only | first start only |

## Login

Every endpoint needs a login, except `login`, `refresh`, `logout` and `/actuator/health`
([contract](../docs/api-v1.md)). Each controller method carries `@RequiresPermission`,
`@AnyLoggedInUser` or `@PublicEndpoint`; a public one is also listed in `SecurityConfig`.

### Token key

`BREAKPOINT_JWT_KEY` signs the access tokens (HS256): at least 32 bytes, random, different in every
environment, never committed. Generate one with `openssl rand -base64 48`
(PowerShell: `[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))`).
A new key ends all access tokens; refresh tokens keep working.

### First Admin

While there is no account at all, the start creates an Admin from `BREAKPOINT_ADMIN_USERNAME` (at
most 50 characters) and `BREAKPOINT_ADMIN_PASSWORD` (at least 12 characters, at most 72 bytes) and
fails without them. Later starts ignore both, so remove the password from the environment.

### Request size

A request body may have at most 64 KB (413 `PAYLOAD_TOO_LARGE`), with or without `Content-Length`
(`foundation/web/BodyLimitFilter`). Multipart is off; an upload endpoint has to turn it on and get
its own limit there.

The three secrets are taken exactly as written: `${...}` and `#{...}` in them mean nothing.

### Attempt limit

Five wrong passwords for one username from one address within 5 minutes block that pair for
5 minutes. It is kept in memory and uses the address of the connection, not `X-Forwarded-For`.
