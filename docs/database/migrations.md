# APIHub Database Migrations

## Technology

- Entity Framework Core 9 (Pomelo 9.0.0 — EF Core 10 not yet supported)
- MySQL 8.4
- dotnet-ef CLI

## Working directory

All commands run from `backend/src/ApiHub.Api/`.

## Create migration

```bash
dotnet ef migrations add MigrationName --output-dir Data/Migrations
```

## Apply migrations

```bash
dotnet ef database update
```

## List migrations

```bash
dotnet ef migrations list
```

## Remove last migration

```bash
dotnet ef migrations remove
```

> Only works if the migration has **not** been applied to the database.

## Rules

1. Never modify an already-applied migration.
2. Review generated SQL before production deployment.
3. Back up production databases before risky schema changes.
4. Keep migrations committed to Git.
5. Apply migrations through a controlled deployment process.
