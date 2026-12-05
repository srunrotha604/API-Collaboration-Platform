using ApiHub.Api.Configuration;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Options;
using MimeKit;

namespace ApiHub.Api.Infrastructure;

public class SmtpEmailService(
    IOptions<EmailSettings> options,
    ILogger<SmtpEmailService> logger) : IEmailService
{
    private readonly EmailSettings _settings = options.Value;

    public async Task SendWorkspaceInvitationAsync(
        string toEmail,
        string workspaceName,
        string role,
        string invitationToken,
        CancellationToken ct = default)
    {
        if (!_settings.IsConfigured)
        {
            logger.LogWarning(
                "Email is not configured — skipping invitation email to {Email}",
                toEmail);
            return;
        }

        var inviteUrl = $"{_settings.WebAppBaseUrl.TrimEnd('/')}/accept-invitation?token={Uri.EscapeDataString(invitationToken)}";

        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(_settings.SenderDisplayName, _settings.SenderAddress));
        message.To.Add(new MailboxAddress(toEmail, toEmail));
        message.Subject = $"You've been invited to join {workspaceName} on APIHub";

        var bodyBuilder = new BodyBuilder
        {
            HtmlBody = BuildInvitationHtml(workspaceName, role, inviteUrl),
            TextBody = $"You've been invited to join {workspaceName} on APIHub as a {role}.\n\nAccept your invitation: {inviteUrl}\n\nThis link expires in 7 days.",
        };
        message.Body = bodyBuilder.ToMessageBody();

        await SendWithRetryAsync(message, toEmail, ct);

        logger.LogInformation(
            "Invitation email sent to {Email} for workspace {WorkspaceName}",
            toEmail,
            workspaceName);
    }

    public async Task SendEmailConfirmationAsync(
        string toEmail,
        string displayName,
        string confirmationToken,
        CancellationToken ct = default)
    {
        if (!_settings.IsConfigured)
        {
            logger.LogWarning(
                "Email is not configured — skipping confirmation email to {Email}",
                toEmail);
            return;
        }

        var confirmUrl = $"{_settings.WebAppBaseUrl.TrimEnd('/')}/confirm-email" +
                         $"?email={Uri.EscapeDataString(toEmail)}" +
                         $"&token={Uri.EscapeDataString(confirmationToken)}";

        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(_settings.SenderDisplayName, _settings.SenderAddress));
        message.To.Add(new MailboxAddress(displayName, toEmail));
        message.Subject = "Confirm your APIHub email address";

        var bodyBuilder = new BodyBuilder
        {
            HtmlBody = BuildConfirmEmailHtml(displayName, confirmUrl),
            TextBody = $"Hi {displayName},\n\nConfirm your APIHub email address by visiting:\n{confirmUrl}\n\nThis link expires in 24 hours. If you didn't create an account, ignore this email.",
        };
        message.Body = bodyBuilder.ToMessageBody();

        await SendWithRetryAsync(message, toEmail, ct);

        logger.LogInformation(
            "Email confirmation sent to {Email}",
            toEmail);
    }

    public async Task SendPasswordResetAsync(
        string toEmail,
        string displayName,
        string resetToken,
        CancellationToken ct = default)
    {
        if (!_settings.IsConfigured)
        {
            logger.LogWarning(
                "Email is not configured — skipping password reset email to {Email}",
                toEmail);
            return;
        }

        var resetUrl = $"{_settings.WebAppBaseUrl.TrimEnd('/')}/reset-password" +
                       $"?email={Uri.EscapeDataString(toEmail)}" +
                       $"&token={Uri.EscapeDataString(resetToken)}";

        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(_settings.SenderDisplayName, _settings.SenderAddress));
        message.To.Add(new MailboxAddress(displayName, toEmail));
        message.Subject = "Reset your APIHub password";

        var bodyBuilder = new BodyBuilder
        {
            HtmlBody = BuildPasswordResetHtml(displayName, resetUrl),
            TextBody = $"Hi {displayName},\n\nReset your password by visiting:\n{resetUrl}\n\nThis link expires in 1 hour. If you didn't request a reset, ignore this email.",
        };
        message.Body = bodyBuilder.ToMessageBody();

        await SendWithRetryAsync(message, toEmail, ct);

        logger.LogInformation(
            "Password reset email sent to {Email}",
            toEmail);
    }

    // One retry after a 2-second delay for transient SMTP failures.
    private async Task SendWithRetryAsync(MimeMessage message, string toEmail, CancellationToken ct)
    {
        for (var attempt = 1; attempt <= 2; attempt++)
        {
            try
            {
                using var client = new SmtpClient();
                // CRL checks can fail on macOS/.NET with no internet access to revocation endpoints
                client.CheckCertificateRevocation = false;

                await client.ConnectAsync(
                    _settings.SmtpHost,
                    _settings.SmtpPort,
                    _settings.UseStartTls ? SecureSocketOptions.StartTls : SecureSocketOptions.Auto,
                    ct);

                // Gmail App Passwords are presented without spaces
                await client.AuthenticateAsync(
                    _settings.Username,
                    _settings.Password.Replace(" ", ""),
                    ct);

                await client.SendAsync(
                    MimeKit.FormatOptions.Default,
                    new MailKit.Net.Smtp.SmtpSendRequest(message),
                    ct);

                await client.DisconnectAsync(quit: true, ct);
                return;
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception ex) when (attempt == 1)
            {
                logger.LogWarning(ex,
                    "SMTP send attempt {Attempt} failed for {Email} — retrying in 2 s",
                    attempt, toEmail);
                await Task.Delay(TimeSpan.FromSeconds(2), ct);
            }
        }
    }

    private static string BuildInvitationHtml(string workspaceName, string role, string inviteUrl) => $"""
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width,initial-scale=1">
        </head>
        <body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:40px 0;">
            <tr><td align="center">
              <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;padding:48px 40px;box-shadow:0 4px 24px rgba(0,0,0,0.07);">
                <tr><td align="center" style="padding-bottom:32px;">
                  <div style="display:inline-block;width:48px;height:48px;background:#6366f1;border-radius:12px;line-height:48px;text-align:center;">
                    <span style="color:#fff;font-size:22px;font-weight:700;">A</span>
                  </div>
                  <h1 style="margin:12px 0 0;font-size:18px;font-weight:700;color:#0f172a;">APIHub</h1>
                </td></tr>
                <tr><td>
                  <h2 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#0f172a;text-align:center;">
                    You&apos;ve been invited!
                  </h2>
                  <p style="margin:0 0 28px;font-size:15px;color:#475569;text-align:center;line-height:1.6;">
                    You&apos;ve been invited to join <strong style="color:#0f172a;">{workspaceName}</strong> as a <strong style="color:#0f172a;">{role}</strong>.
                  </p>
                  <table width="100%" cellpadding="0" cellspacing="0">
                    <tr><td align="center" style="padding-bottom:32px;">
                      <a href="{inviteUrl}"
                         style="display:inline-block;padding:14px 32px;background:#6366f1;color:#ffffff;text-decoration:none;border-radius:10px;font-size:15px;font-weight:600;">
                        Accept invitation
                      </a>
                    </td></tr>
                  </table>
                  <p style="margin:0 0 6px;font-size:13px;color:#94a3b8;text-align:center;">
                    Or paste this link in your browser:
                  </p>
                  <p style="margin:0 0 32px;font-size:12px;color:#94a3b8;text-align:center;word-break:break-all;">
                    <a href="{inviteUrl}" style="color:#6366f1;">{inviteUrl}</a>
                  </p>
                  <hr style="border:none;border-top:1px solid #e2e8f0;margin:0 0 24px;">
                  <p style="margin:0;font-size:12px;color:#cbd5e1;text-align:center;">
                    This invitation expires in 7 days. If you weren&apos;t expecting this, you can safely ignore this email.
                  </p>
                </td></tr>
              </table>
            </td></tr>
          </table>
        </body>
        </html>
        """;

    private static string BuildConfirmEmailHtml(string displayName, string confirmUrl) => $"""
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width,initial-scale=1">
        </head>
        <body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:40px 0;">
            <tr><td align="center">
              <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;padding:48px 40px;box-shadow:0 4px 24px rgba(0,0,0,0.07);">
                <tr><td align="center" style="padding-bottom:32px;">
                  <div style="display:inline-block;width:48px;height:48px;background:#6366f1;border-radius:12px;line-height:48px;text-align:center;">
                    <span style="color:#fff;font-size:22px;font-weight:700;">A</span>
                  </div>
                  <h1 style="margin:12px 0 0;font-size:18px;font-weight:700;color:#0f172a;">APIHub</h1>
                </td></tr>
                <tr><td>
                  <h2 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#0f172a;text-align:center;">
                    Confirm your email
                  </h2>
                  <p style="margin:0 0 28px;font-size:15px;color:#475569;text-align:center;line-height:1.6;">
                    Hi <strong style="color:#0f172a;">{displayName}</strong>, click below to confirm your APIHub email address.
                  </p>
                  <table width="100%" cellpadding="0" cellspacing="0">
                    <tr><td align="center" style="padding-bottom:32px;">
                      <a href="{confirmUrl}"
                         style="display:inline-block;padding:14px 32px;background:#6366f1;color:#ffffff;text-decoration:none;border-radius:10px;font-size:15px;font-weight:600;">
                        Confirm email
                      </a>
                    </td></tr>
                  </table>
                  <p style="margin:0 0 6px;font-size:13px;color:#94a3b8;text-align:center;">
                    Or paste this link in your browser:
                  </p>
                  <p style="margin:0 0 32px;font-size:12px;color:#94a3b8;text-align:center;word-break:break-all;">
                    <a href="{confirmUrl}" style="color:#6366f1;">{confirmUrl}</a>
                  </p>
                  <hr style="border:none;border-top:1px solid #e2e8f0;margin:0 0 24px;">
                  <p style="margin:0;font-size:12px;color:#cbd5e1;text-align:center;">
                    This link expires in 24 hours. If you didn&apos;t create an APIHub account, ignore this email.
                  </p>
                </td></tr>
              </table>
            </td></tr>
          </table>
        </body>
        </html>
        """;

    private static string BuildPasswordResetHtml(string displayName, string resetUrl) => $"""
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width,initial-scale=1">
        </head>
        <body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:40px 0;">
            <tr><td align="center">
              <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;padding:48px 40px;box-shadow:0 4px 24px rgba(0,0,0,0.07);">
                <tr><td align="center" style="padding-bottom:32px;">
                  <div style="display:inline-block;width:48px;height:48px;background:#6366f1;border-radius:12px;line-height:48px;text-align:center;">
                    <span style="color:#fff;font-size:22px;font-weight:700;">A</span>
                  </div>
                  <h1 style="margin:12px 0 0;font-size:18px;font-weight:700;color:#0f172a;">APIHub</h1>
                </td></tr>
                <tr><td>
                  <h2 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#0f172a;text-align:center;">
                    Reset your password
                  </h2>
                  <p style="margin:0 0 28px;font-size:15px;color:#475569;text-align:center;line-height:1.6;">
                    Hi <strong style="color:#0f172a;">{displayName}</strong>, we received a request to reset your APIHub password.
                  </p>
                  <table width="100%" cellpadding="0" cellspacing="0">
                    <tr><td align="center" style="padding-bottom:32px;">
                      <a href="{resetUrl}"
                         style="display:inline-block;padding:14px 32px;background:#6366f1;color:#ffffff;text-decoration:none;border-radius:10px;font-size:15px;font-weight:600;">
                        Reset password
                      </a>
                    </td></tr>
                  </table>
                  <p style="margin:0 0 6px;font-size:13px;color:#94a3b8;text-align:center;">
                    Or paste this link in your browser:
                  </p>
                  <p style="margin:0 0 32px;font-size:12px;color:#94a3b8;text-align:center;word-break:break-all;">
                    <a href="{resetUrl}" style="color:#6366f1;">{resetUrl}</a>
                  </p>
                  <hr style="border:none;border-top:1px solid #e2e8f0;margin:0 0 24px;">
                  <p style="margin:0;font-size:12px;color:#cbd5e1;text-align:center;">
                    This link expires in 1 hour. If you didn&apos;t request a password reset, ignore this email.
                  </p>
                </td></tr>
              </table>
            </td></tr>
          </table>
        </body>
        </html>
        """;
}
