FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY *.csproj .
RUN dotnet restore

COPY . .
RUN dotnet publish -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble AS runtime
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Create a non-root user for the application process.
RUN useradd --system --no-create-home --shell /usr/sbin/nologin apihub

# Copy published output and assign ownership before switching user.
COPY --from=build --chown=apihub:apihub /app/publish .

# Pre-create volume mount points with correct ownership so Docker preserves them
# when volumes are attached. Without this the directories inherit root ownership.
RUN mkdir -p /app/data/request-files /app/data-protection-keys \
    && chown -R apihub:apihub /app/data /app/data-protection-keys

USER apihub

EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -f http://localhost:8080/health/live || exit 1

ENTRYPOINT ["dotnet", "ApiHub.Api.dll"]
