using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ApiHub.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class RepairEnvironmentAuditJsonColumn : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Repair migration for databases where AddEnvironmentResolutionAudit was recorded
            // in __EFMigrationsHistory but the column was never materialised (schema drift).
            // ADD COLUMN IF NOT EXISTS is MariaDB-only; MySQL 8 requires a stored procedure
            // to conditionally add the column only when it is absent.
            migrationBuilder.Sql(
                "DROP PROCEDURE IF EXISTS `_ApihubRepairAuditCol`;",
                suppressTransaction: true);
            migrationBuilder.Sql("""
                CREATE PROCEDURE `_ApihubRepairAuditCol`()
                BEGIN
                    DECLARE col_count INT DEFAULT 0;
                    SELECT COUNT(*) INTO col_count
                    FROM information_schema.COLUMNS
                    WHERE TABLE_SCHEMA = DATABASE()
                      AND TABLE_NAME   = 'RequestHistories'
                      AND COLUMN_NAME  = 'EnvironmentAuditJson';
                    IF col_count = 0 THEN
                        ALTER TABLE `RequestHistories`
                            ADD COLUMN `EnvironmentAuditJson` LONGTEXT CHARACTER SET utf8mb4 NULL;
                    END IF;
                END
                """,
                suppressTransaction: true);
            migrationBuilder.Sql(
                "CALL `_ApihubRepairAuditCol`();",
                suppressTransaction: true);
            migrationBuilder.Sql(
                "DROP PROCEDURE IF EXISTS `_ApihubRepairAuditCol`;",
                suppressTransaction: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "EnvironmentAuditJson",
                table: "RequestHistories");
        }
    }
}
