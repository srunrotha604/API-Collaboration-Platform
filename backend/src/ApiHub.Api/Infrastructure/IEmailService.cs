namespace ApiHub.Api.Infrastructure;

public interface IEmailService
{
    Task SendWorkspaceInvitationAsync(
        string toEmail,
        string workspaceName,
        string role,
        string invitationToken,
        CancellationToken ct = default);
}
