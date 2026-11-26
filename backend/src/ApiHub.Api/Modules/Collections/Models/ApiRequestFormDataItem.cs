namespace ApiHub.Api.Modules.Collections.Models;

public sealed record ApiRequestFormDataItem(
    string Key,
    string? Value,
    string Type = "text",
    Guid? FileId = null,
    string? FileName = null,
    string? ContentType = null
);
