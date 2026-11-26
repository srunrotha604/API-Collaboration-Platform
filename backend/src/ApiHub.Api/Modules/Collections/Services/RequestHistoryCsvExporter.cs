using System.Text;
using ApiHub.Api.Modules.Collections.Models;

namespace ApiHub.Api.Modules.Collections.Services;

public static class RequestHistoryCsvExporter
{
    public static byte[] Export(
        IReadOnlyCollection<RequestHistoryResponse> records)
    {
        var builder = new StringBuilder();

        builder.AppendLine(
            "Id,ApiRequestId,Method,Url,StatusCode,DurationMs,IsSuccessful,ErrorMessage,StartedAt,CompletedAt,ReasonPhrase,ContentType,ResponseSizeBytes,ResponseBodyTruncated");

        foreach (var item in records)
        {
            var values = new[]
            {
                item.Id.ToString(),
                item.ApiRequestId.ToString(),
                item.Method,
                item.Url,
                item.StatusCode?.ToString() ?? "",
                item.DurationMs.ToString(),
                item.IsSuccessful.ToString(),
                item.ErrorMessage ?? "",
                item.StartedAt.ToString("O"),
                item.CompletedAt?.ToString("O") ?? "",
                item.ReasonPhrase ?? "",
                item.ContentType ?? "",
                item.ResponseSizeBytes?.ToString() ?? "",
                item.ResponseBodyTruncated.ToString()
            };

            builder.AppendLine(string.Join(
                ",",
                values.Select(EscapeCsv)));
        }

        return Encoding.UTF8.GetBytes(builder.ToString());
    }

    private static string EscapeCsv(string value)
    {
        // Prevent spreadsheet formula injection.
        if (value.Length > 0 &&
            value[0] is '=' or '+' or '-' or '@' or '\t' or '\r')
        {
            value = "'" + value;
        }

        return "\"" + value.Replace("\"", "\"\"") + "\"";
    }
}
