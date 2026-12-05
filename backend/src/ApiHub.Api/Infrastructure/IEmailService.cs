namespace ApiHub.Api.Infrastructure;

public interface IEmailService
{
    Task SendWorkspaceInvitationAsync(
        string toEmail,
        string workspaceName,
        string role,
        string invitationToken,
        CancellationToken ct = default);

    Task SendEmailConfirmationAsync(
        string toEmail,
        string displayName,
        string confirmationToken,
        CancellationToken ct = default);

    Task SendPasswordResetAsync(
        string toEmail,
        string displayName,
        string resetToken,
        CancellationToken ct = default);
}
