using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ApiHub.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddCollectionFolders : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "Name",
                table: "CollectionFolders",
                type: "varchar(150)",
                maxLength: 150,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "varchar(200)",
                oldMaxLength: 200)
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<DateTime>(
                name: "CreatedAt",
                table: "CollectionFolders",
                type: "datetime(6)",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));

            migrationBuilder.AddColumn<string>(
                name: "CreatedByUserId",
                table: "CollectionFolders",
                type: "varchar(255)",
                nullable: false,
                defaultValue: "")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "Description",
                table: "CollectionFolders",
                type: "varchar(1000)",
                maxLength: 1000,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<DateTime>(
                name: "UpdatedAt",
                table: "CollectionFolders",
                type: "datetime(6)",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));

            migrationBuilder.CreateIndex(
                name: "IX_CollectionFolders_CreatedByUserId",
                table: "CollectionFolders",
                column: "CreatedByUserId");

            migrationBuilder.AddForeignKey(
                name: "FK_CollectionFolders_AspNetUsers_CreatedByUserId",
                table: "CollectionFolders",
                column: "CreatedByUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_CollectionFolders_AspNetUsers_CreatedByUserId",
                table: "CollectionFolders");

            migrationBuilder.DropIndex(
                name: "IX_CollectionFolders_CreatedByUserId",
                table: "CollectionFolders");

            migrationBuilder.DropColumn(
                name: "CreatedAt",
                table: "CollectionFolders");

            migrationBuilder.DropColumn(
                name: "CreatedByUserId",
                table: "CollectionFolders");

            migrationBuilder.DropColumn(
                name: "Description",
                table: "CollectionFolders");

            migrationBuilder.DropColumn(
                name: "UpdatedAt",
                table: "CollectionFolders");

            migrationBuilder.AlterColumn<string>(
                name: "Name",
                table: "CollectionFolders",
                type: "varchar(200)",
                maxLength: 200,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "varchar(150)",
                oldMaxLength: 150)
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");
        }
    }
}
