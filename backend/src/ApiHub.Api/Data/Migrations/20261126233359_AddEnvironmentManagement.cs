using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ApiHub.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddEnvironmentManagement : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "ActiveEnvironmentId",
                table: "WorkspaceMembers",
                type: "char(36)",
                nullable: true,
                collation: "ascii_general_ci");

            migrationBuilder.CreateTable(
                name: "WorkspaceEnvironments",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "char(36)", nullable: false, collation: "ascii_general_ci"),
                    WorkspaceId = table.Column<Guid>(type: "char(36)", nullable: false, collation: "ascii_general_ci"),
                    Name = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false)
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
                    table.PrimaryKey("PK_WorkspaceEnvironments", x => x.Id);
                    table.UniqueConstraint("AK_WorkspaceEnvironments_Id_WorkspaceId", x => new { x.Id, x.WorkspaceId });
                    table.ForeignKey(
                        name: "FK_WorkspaceEnvironments_AspNetUsers_CreatedByUserId",
                        column: x => x.CreatedByUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_WorkspaceEnvironments_Workspaces_WorkspaceId",
                        column: x => x.WorkspaceId,
                        principalTable: "Workspaces",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "WorkspaceEnvironmentVariables",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "char(36)", nullable: false, collation: "ascii_general_ci"),
                    EnvironmentId = table.Column<Guid>(type: "char(36)", nullable: false, collation: "ascii_general_ci"),
                    Key = table.Column<string>(type: "varchar(150)", maxLength: 150, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Value = table.Column<string>(type: "longtext", nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    IsSecret = table.Column<bool>(type: "tinyint(1)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WorkspaceEnvironmentVariables", x => x.Id);
                    table.ForeignKey(
                        name: "FK_WorkspaceEnvironmentVariables_WorkspaceEnvironments_Environm~",
                        column: x => x.EnvironmentId,
                        principalTable: "WorkspaceEnvironments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_WorkspaceMembers_ActiveEnvironmentId_WorkspaceId",
                table: "WorkspaceMembers",
                columns: new[] { "ActiveEnvironmentId", "WorkspaceId" });

            migrationBuilder.CreateIndex(
                name: "IX_WorkspaceEnvironments_CreatedByUserId",
                table: "WorkspaceEnvironments",
                column: "CreatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_WorkspaceEnvironments_WorkspaceId_Name",
                table: "WorkspaceEnvironments",
                columns: new[] { "WorkspaceId", "Name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_WorkspaceEnvironmentVariables_EnvironmentId_Key",
                table: "WorkspaceEnvironmentVariables",
                columns: new[] { "EnvironmentId", "Key" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_WorkspaceEnvironmentVariables_UpdatedAt",
                table: "WorkspaceEnvironmentVariables",
                column: "UpdatedAt");

            migrationBuilder.AddForeignKey(
                name: "FK_WorkspaceMembers_WorkspaceEnvironments_ActiveEnvironmentId_W~",
                table: "WorkspaceMembers",
                columns: new[] { "ActiveEnvironmentId", "WorkspaceId" },
                principalTable: "WorkspaceEnvironments",
                principalColumns: new[] { "Id", "WorkspaceId" },
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_WorkspaceMembers_WorkspaceEnvironments_ActiveEnvironmentId_W~",
                table: "WorkspaceMembers");

            migrationBuilder.DropTable(
                name: "WorkspaceEnvironmentVariables");

            migrationBuilder.DropTable(
                name: "WorkspaceEnvironments");

            migrationBuilder.DropIndex(
                name: "IX_WorkspaceMembers_ActiveEnvironmentId_WorkspaceId",
                table: "WorkspaceMembers");

            migrationBuilder.DropColumn(
                name: "ActiveEnvironmentId",
                table: "WorkspaceMembers");
        }
    }
}
