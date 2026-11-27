namespace ApiHub.Api.Modules.Environments.Exceptions;

public sealed class EnvironmentResolutionException : Exception
{
    public string ErrorCode { get; }

    public EnvironmentResolutionException(
        string errorCode,
        string message) : base(message)
    {
        ErrorCode = errorCode;
    }
}
