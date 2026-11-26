import { HubConnection, HubConnectionState } from "@microsoft/signalr";

export interface WorkspaceUserPresence {
  userId: string;
  displayName: string;
  email: string;
  connectedAt: string;
}

export async function joinWorkspace(
  connection: HubConnection,
  workspaceId: string
): Promise<WorkspaceUserPresence[]> {
  if (connection.state !== HubConnectionState.Connected) {
    throw new Error("SignalR connection is not connected.");
  }

  await connection.invoke("JoinWorkspace", workspaceId);

  return connection.invoke<WorkspaceUserPresence[]>(
    "GetOnlineUsers",
    workspaceId
  );
}

export async function leaveWorkspace(
  connection: HubConnection,
  workspaceId: string
): Promise<void> {
  if (connection.state !== HubConnectionState.Connected) {
    return;
  }

  await connection.invoke("LeaveWorkspace", workspaceId);
}
