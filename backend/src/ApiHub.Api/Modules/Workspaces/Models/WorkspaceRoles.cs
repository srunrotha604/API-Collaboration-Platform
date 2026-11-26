namespace ApiHub.Api.Modules.Workspaces.Models;

public static class WorkspaceRoles
{
    public const string Owner = "Owner";
    public const string Admin = "Admin";
    public const string Member = "Member";

    public static bool IsValid(string? role)
    {
        return role is Owner or Admin or Member;
    }

    public static bool CanManageMembers(string role)
    {
        return role is Owner or Admin;
    }

    public static bool CanManageWorkspace(string role)
    {
        return role == Owner;
    }
}
