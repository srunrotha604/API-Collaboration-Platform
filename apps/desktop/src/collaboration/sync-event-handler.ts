import type {
  SyncEvent,
  CollectionCreatedEvent,
  CollectionUpdatedEvent,
  CollectionDeletedEvent,
  FolderCreatedEvent,
  FolderUpdatedEvent,
  FolderMovedEvent,
  FolderDeletedEvent,
  RequestCreatedEvent,
  RequestUpdatedEvent,
  RequestDeletedEvent,
  RequestMovedEvent,
  RequestReorderedEvent,
} from "./sync.types";

export interface SyncHandlers {
  onCollectionCreated?(e: CollectionCreatedEvent): void;
  onCollectionUpdated?(e: CollectionUpdatedEvent): void;
  onCollectionDeleted?(e: CollectionDeletedEvent): void;
  onFolderCreated?(e: FolderCreatedEvent): void;
  onFolderUpdated?(e: FolderUpdatedEvent): void;
  onFolderMoved?(e: FolderMovedEvent): void;
  onFolderDeleted?(e: FolderDeletedEvent): void;
  onRequestCreated?(e: RequestCreatedEvent): void;
  onRequestUpdated?(e: RequestUpdatedEvent): void;
  onRequestDeleted?(e: RequestDeletedEvent): void;
  onRequestMoved?(e: RequestMovedEvent): void;
  onRequestReordered?(e: RequestReorderedEvent): void;
}

export function routeSyncEvent(event: SyncEvent, handlers: SyncHandlers): void {
  switch (event.type) {
    case "CollectionCreated":  handlers.onCollectionCreated?.(event.payload);  break;
    case "CollectionUpdated":  handlers.onCollectionUpdated?.(event.payload);  break;
    case "CollectionDeleted":  handlers.onCollectionDeleted?.(event.payload);  break;
    case "FolderCreated":      handlers.onFolderCreated?.(event.payload);      break;
    case "FolderUpdated":      handlers.onFolderUpdated?.(event.payload);      break;
    case "FolderMoved":        handlers.onFolderMoved?.(event.payload);        break;
    case "FolderDeleted":      handlers.onFolderDeleted?.(event.payload);      break;
    case "RequestCreated":     handlers.onRequestCreated?.(event.payload);     break;
    case "RequestUpdated":     handlers.onRequestUpdated?.(event.payload);     break;
    case "RequestDeleted":     handlers.onRequestDeleted?.(event.payload);     break;
    case "RequestMoved":       handlers.onRequestMoved?.(event.payload);       break;
    case "RequestReordered":   handlers.onRequestReordered?.(event.payload);   break;
  }
}
