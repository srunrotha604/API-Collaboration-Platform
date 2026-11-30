import { HubConnection, HubConnectionState } from "@microsoft/signalr";

import { createWorkspaceConnection } from "./workspace-connection";
import { joinWorkspace } from "./workspace-sync";

export class WorkspaceConnectionManager {
  private connection: HubConnection;
  private workspaceIds = new Set<string>();
  private onWorkspaceUsersChanged?: (
    workspaceId: string,
    users: unknown[]
  ) => void;

  constructor(accessTokenFactory: () => Promise<string>) {
    this.connection = createWorkspaceConnection(accessTokenFactory);

    this.connection.onreconnected(async () => {
      console.info("SignalR reconnected.");
      await this.restoreWorkspaces();
    });

    this.connection.onclose((error) => {
      console.warn("SignalR connection closed.", error);
    });
  }

  async connect(): Promise<void> {
    if (this.connection.state === HubConnectionState.Connected) {
      return;
    }

    if (this.connection.state !== HubConnectionState.Disconnected) {
      return;
    }

    await this.connection.start();
    console.info("SignalR connected.");
  }

  async join(workspaceId: string): Promise<void> {
    this.workspaceIds.add(workspaceId);

    if (this.connection.state !== HubConnectionState.Connected) {
      return;
    }

    const users = await joinWorkspace(this.connection, workspaceId);
    this.onWorkspaceUsersChanged?.(workspaceId, users);
  }

  async leave(workspaceId: string): Promise<void> {
    this.workspaceIds.delete(workspaceId);

    if (this.connection.state === HubConnectionState.Connected) {
      await this.connection.invoke("LeaveWorkspace", workspaceId);
    }
  }

  setWorkspaceUsersHandler(
    handler: (workspaceId: string, users: unknown[]) => void
  ): void {
    this.onWorkspaceUsersChanged = handler;
  }

  getConnection(): HubConnection {
    return this.connection;
  }

  async disconnect(): Promise<void> {
    this.workspaceIds.clear();

    if (this.connection.state !== HubConnectionState.Disconnected) {
      await this.connection.stop();
    }
  }

  private async restoreWorkspaces(): Promise<void> {
    for (const workspaceId of this.workspaceIds) {
      try {
        const users = await joinWorkspace(this.connection, workspaceId);
        this.onWorkspaceUsersChanged?.(workspaceId, users);
      } catch (error) {
        console.error(`Failed to restore workspace ${workspaceId}`, error);
      }
    }
  }
}
