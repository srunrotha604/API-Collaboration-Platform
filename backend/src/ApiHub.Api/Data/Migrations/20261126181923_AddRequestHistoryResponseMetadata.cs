using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ApiHub.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddRequestHistoryResponseMetadata : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ContentType",
                table: "RequestHistories",
                type: "varchar(255)",
                maxLength: 255,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "ReasonPhrase",
                table: "RequestHistories",
                type: "varchar(200)",
                maxLength: 200,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<bool>(
                name: "ResponseBodyTruncated",
                table: "RequestHistories",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "ResponseHeadersJson",
                table: "RequestHistories",
                type: "longtext",
                nullable: false)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<long>(
                name: "ResponseSizeBytes",
                table: "RequestHistories",
                type: "bigint",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ContentType",
                table: "RequestHistories");

            migrationBuilder.DropColumn(
                name: "ReasonPhrase",
                table: "RequestHistories");

            migrationBuilder.DropColumn(
                name: "ResponseBodyTruncated",
                table: "RequestHistories");

            migrationBuilder.DropColumn(
                name: "ResponseHeadersJson",
                table: "RequestHistories");

            migrationBuilder.DropColumn(
                name: "ResponseSizeBytes",
                table: "RequestHistories");
        }
    }
}
