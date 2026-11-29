namespace ApiHub.Api.Configuration;

public class EmailSettings
{
    public const string Section = "Email";

    public string SmtpHost { get; set; } = "smtp.gmail.com";
    public int SmtpPort { get; set; } = 587;
    public bool UseStartTls { get; set; } = true;
    public string SenderAddress { get; set; } = string.Empty;
    public string SenderDisplayName { get; set; } = "APIHub";
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string WebAppBaseUrl { get; set; } = "http://localhost:3000";

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(SenderAddress) &&
        !string.IsNullOrWhiteSpace(Password);
}
