import type { Guid, ISODateTime } from "./common";

export interface Environment {
  id: Guid;
  workspaceId: Guid;
  name: string;
  description?: string | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface EnvironmentVariable {
  id: Guid;
  environmentId: Guid;
  name: string;
  value?: string | null;
  isSecret: boolean;
  hasValue: boolean;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}
