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

## Variables

| Name | `dev` | otherwise |
|---|---|---|
| `MARIADB_HOST` | optional (`localhost`) | required |
| `MARIADB_PORT` | optional (`3306`) | required |
| `MARIADB_DATABASE` | optional (`breakpoint`) | required |
| `MARIADB_USER` | optional (`breakpoint`) | required |
| `MARIADB_PASSWORD` | required | required |
