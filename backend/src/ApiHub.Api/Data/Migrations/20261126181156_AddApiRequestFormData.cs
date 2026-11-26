using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ApiHub.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddApiRequestFormData : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_RequestHistories_AspNetUsers_UserId",
                table: "RequestHistories");

            migrationBuilder.DropIndex(
                name: "IX_RequestHistories_ExecutedAt",
                table: "RequestHistories");

            migrationBuilder.DropIndex(
                name: "IX_RequestHistories_UserId",
                table: "RequestHistories");

            migrationBuilder.RenameColumn(
                name: "ExecutedAt",
                table: "RequestHistories",
                newName: "StartedAt");

            migrationBuilder.AlterColumn<string>(
                name: "Url",
                table: "RequestHistories",
                type: "varchar(4000)",
                maxLength: 4000,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "varchar(2000)",
                oldMaxLength: 2000)
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AlterColumn<int>(
                name: "StatusCode",
                table: "RequestHistories",
                type: "int",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "int");

            migrationBuilder.AddColumn<Guid>(
                name: "ApiRequestId",
                table: "RequestHistories",
                type: "char(36)",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                collation: "ascii_general_ci");

            migrationBuilder.AddColumn<DateTime>(
                name: "CompletedAt",
                table: "RequestHistories",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ErrorMessage",
                table: "RequestHistories",
                type: "varchar(2000)",
                maxLength: 2000,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<bool>(
                name: "IsSuccessful",
                table: "RequestHistories",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "DeprecationMessage",
                table: "ApiRequests",
                type: "varchar(1000)",
                maxLength: 1000,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "Documentation",
                table: "ApiRequests",
                type: "longtext",
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "FormDataJson",
                table: "ApiRequests",
                type: "longtext",
                nullable: false)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<bool>(
                name: "IsDeprecated",
                table: "ApiRequests",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Summary",
                table: "ApiRequests",
                type: "varchar(500)",
                maxLength: 500,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "ApiRequestExamples",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "char(36)", nullable: false, collation: "ascii_general_ci"),
                    ApiRequestId = table.Column<Guid>(type: "char(36)", nullable: false, collation: "ascii_general_ci"),
                    Name = table.Column<string>(type: "varchar(150)", maxLength: 150, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    StatusCode = table.Column<int>(type: "int", nullable: false),
                    HeadersJson = table.Column<string>(type: "longtext", nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Body = table.Column<string>(type: "longtext", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Description = table.Column<string>(type: "varchar(1000)", maxLength: 1000, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    CreatedByUserId = table.Column<string>(type: "varchar(255)", nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ApiRequestExamples", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ApiRequestExamples_ApiRequests_ApiRequestId",
                        column: x => x.ApiRequestId,
                        principalTable: "ApiRequests",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ApiRequestExamples_AspNetUsers_CreatedByUserId",
                        column: x => x.CreatedByUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "ApiRequestTags",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "char(36)", nullable: false, collation: "ascii_general_ci"),
                    CollectionId = table.Column<Guid>(type: "char(36)", nullable: false, collation: "ascii_general_ci"),
                    Name = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Color = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ApiRequestTags", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ApiRequestTags_Collections_CollectionId",
                        column: x => x.CollectionId,
                        principalTable: "Collections",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "ApiRequestTagAssignments",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "char(36)", nullable: false, collation: "ascii_general_ci"),
                    ApiRequestId = table.Column<Guid>(type: "char(36)", nullable: false, collation: "ascii_general_ci"),
                    TagId = table.Column<Guid>(type: "char(36)", nullable: false, collation: "ascii_general_ci"),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ApiRequestTagAssignments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ApiRequestTagAssignments_ApiRequestTags_TagId",
                        column: x => x.TagId,
                        principalTable: "ApiRequestTags",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ApiRequestTagAssignments_ApiRequests_ApiRequestId",
                        column: x => x.ApiRequestId,
                        principalTable: "ApiRequests",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_RequestHistories_ApiRequestId_StartedAt",
                table: "RequestHistories",
                columns: new[] { "ApiRequestId", "StartedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_RequestHistories_UserId_StartedAt",
                table: "RequestHistories",
                columns: new[] { "UserId", "StartedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_ApiRequestExamples_ApiRequestId",
                table: "ApiRequestExamples",
                column: "ApiRequestId");

            migrationBuilder.CreateIndex(
                name: "IX_ApiRequestExamples_CreatedByUserId",
                table: "ApiRequestExamples",
                column: "CreatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_ApiRequestTagAssignments_ApiRequestId_TagId",
                table: "ApiRequestTagAssignments",
                columns: new[] { "ApiRequestId", "TagId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ApiRequestTagAssignments_TagId",
                table: "ApiRequestTagAssignments",
                column: "TagId");

            migrationBuilder.CreateIndex(
                name: "IX_ApiRequestTags_CollectionId_Name",
                table: "ApiRequestTags",
                columns: new[] { "CollectionId", "Name" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_RequestHistories_ApiRequests_ApiRequestId",
                table: "RequestHistories",
                column: "ApiRequestId",
                principalTable: "ApiRequests",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_RequestHistories_AspNetUsers_UserId",
                table: "RequestHistories",
                column: "UserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_RequestHistories_ApiRequests_ApiRequestId",
                table: "RequestHistories");

            migrationBuilder.DropForeignKey(
                name: "FK_RequestHistories_AspNetUsers_UserId",
                table: "RequestHistories");

            migrationBuilder.DropTable(
                name: "ApiRequestExamples");

            migrationBuilder.DropTable(
                name: "ApiRequestTagAssignments");

            migrationBuilder.DropTable(
                name: "ApiRequestTags");

            migrationBuilder.DropIndex(
                name: "IX_RequestHistories_ApiRequestId_StartedAt",
                table: "RequestHistories");

            migrationBuilder.DropIndex(
                name: "IX_RequestHistories_UserId_StartedAt",
                table: "RequestHistories");

            migrationBuilder.DropColumn(
                name: "ApiRequestId",
                table: "RequestHistories");

            migrationBuilder.DropColumn(
                name: "CompletedAt",
                table: "RequestHistories");

            migrationBuilder.DropColumn(
                name: "ErrorMessage",
                table: "RequestHistories");

            migrationBuilder.DropColumn(
                name: "IsSuccessful",
                table: "RequestHistories");

            migrationBuilder.DropColumn(
                name: "DeprecationMessage",
                table: "ApiRequests");

            migrationBuilder.DropColumn(
                name: "Documentation",
                table: "ApiRequests");

            migrationBuilder.DropColumn(
                name: "FormDataJson",
                table: "ApiRequests");

            migrationBuilder.DropColumn(
                name: "IsDeprecated",
                table: "ApiRequests");

            migrationBuilder.DropColumn(
                name: "Summary",
                table: "ApiRequests");

            migrationBuilder.RenameColumn(
                name: "StartedAt",
                table: "RequestHistories",
                newName: "ExecutedAt");

            migrationBuilder.AlterColumn<string>(
                name: "Url",
                table: "RequestHistories",
                type: "varchar(2000)",
                maxLength: 2000,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "varchar(4000)",
                oldMaxLength: 4000)
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AlterColumn<int>(
                name: "StatusCode",
                table: "RequestHistories",
                type: "int",
                nullable: false,
                defaultValue: 0,
                oldClrType: typeof(int),
                oldType: "int",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_RequestHistories_ExecutedAt",
                table: "RequestHistories",
                column: "ExecutedAt");

            migrationBuilder.CreateIndex(
                name: "IX_RequestHistories_UserId",
                table: "RequestHistories",
                column: "UserId");

            migrationBuilder.AddForeignKey(
                name: "FK_RequestHistories_AspNetUsers_UserId",
                table: "RequestHistories",
                column: "UserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
