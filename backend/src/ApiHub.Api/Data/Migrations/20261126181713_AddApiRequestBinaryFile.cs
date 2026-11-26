using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ApiHub.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddApiRequestBinaryFile : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "BinaryFileId",
                table: "ApiRequests",
                type: "char(36)",
                nullable: true,
                collation: "ascii_general_ci");

            migrationBuilder.CreateIndex(
                name: "IX_ApiRequests_BinaryFileId",
                table: "ApiRequests",
                column: "BinaryFileId");

            migrationBuilder.AddForeignKey(
                name: "FK_ApiRequests_ApiRequestFiles_BinaryFileId",
                table: "ApiRequests",
                column: "BinaryFileId",
                principalTable: "ApiRequestFiles",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ApiRequests_ApiRequestFiles_BinaryFileId",
                table: "ApiRequests");

            migrationBuilder.DropIndex(
                name: "IX_ApiRequests_BinaryFileId",
                table: "ApiRequests");

            migrationBuilder.DropColumn(
                name: "BinaryFileId",
                table: "ApiRequests");
        }
    }
}
