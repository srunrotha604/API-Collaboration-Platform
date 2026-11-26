using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ApiHub.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddApiRequestSortOrder : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "SortOrder",
                table: "ApiRequests",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateIndex(
                name: "IX_ApiRequests_CollectionId_FolderId_SortOrder",
                table: "ApiRequests",
                columns: new[] { "CollectionId", "FolderId", "SortOrder" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_ApiRequests_CollectionId_FolderId_SortOrder",
                table: "ApiRequests");

            migrationBuilder.DropColumn(
                name: "SortOrder",
                table: "ApiRequests");
        }
    }
}
