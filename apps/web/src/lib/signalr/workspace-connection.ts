import {
  HubConnection,
  HubConnectionBuilder,
  LogLevel,
} from "@microsoft/signalr";

export function createWorkspaceConnection(
  accessTokenFactory: () => Promise<string>
): HubConnection {
  return new HubConnectionBuilder()
    .withUrl(`${process.env.NEXT_PUBLIC_API_URL}/hubs/workspaces`, {
      accessTokenFactory,
    })
    .withAutomaticReconnect({
      nextRetryDelayInMilliseconds: (context) => {
        if (context.previousRetryCount >= 10) {
          return null;
        }

        const delays = [0, 2000, 5000, 10000, 15000, 30000];

        return delays[Math.min(context.previousRetryCount, delays.length - 1)];
      },
    })
    .configureLogging(LogLevel.Information)
    .build();
}
