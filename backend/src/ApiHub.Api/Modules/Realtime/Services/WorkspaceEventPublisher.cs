using ApiHub.Api.Modules.Realtime.DTOs;
using ApiHub.Api.Modules.Realtime.Events;
using ApiHub.Api.Modules.Realtime.Hubs;
using Microsoft.AspNetCore.SignalR;

namespace ApiHub.Api.Modules.Realtime.Services;

public sealed class WorkspaceEventPublisher(IHubContext<WorkspaceHub> hubContext)
{
    public Task CollectionCreatedAsync(
        CollectionCreatedEvent payload,
        CancellationToken cancellationToken = default) =>
        hubContext.Clients
            .Group(WorkspaceHub.GetWorkspaceGroup(payload.WorkspaceId))
            .SendAsync(WorkspaceEvents.CollectionCreated, payload, cancellationToken);

    public Task CollectionUpdatedAsync(
        CollectionUpdatedEvent payload,
        CancellationToken cancellationToken = default) =>
        hubContext.Clients
            .Group(WorkspaceHub.GetWorkspaceGroup(payload.WorkspaceId))
            .SendAsync(WorkspaceEvents.CollectionUpdated, payload, cancellationToken);

    public Task CollectionDeletedAsync(
        CollectionDeletedEvent payload,
        CancellationToken cancellationToken = default) =>
        hubContext.Clients
            .Group(WorkspaceHub.GetWorkspaceGroup(payload.WorkspaceId))
            .SendAsync(WorkspaceEvents.CollectionDeleted, payload, cancellationToken);

    public Task FolderCreatedAsync(
        FolderCreatedEvent payload,
        CancellationToken cancellationToken = default) =>
        hubContext.Clients
            .Group(WorkspaceHub.GetWorkspaceGroup(payload.WorkspaceId))
            .SendAsync(WorkspaceEvents.FolderCreated, payload, cancellationToken);

    public Task FolderUpdatedAsync(
        FolderUpdatedEvent payload,
        CancellationToken cancellationToken = default) =>
        hubContext.Clients
            .Group(WorkspaceHub.GetWorkspaceGroup(payload.WorkspaceId))
            .SendAsync(WorkspaceEvents.FolderUpdated, payload, cancellationToken);

    public Task FolderMovedAsync(
        FolderMovedEvent payload,
        CancellationToken cancellationToken = default) =>
        hubContext.Clients
            .Group(WorkspaceHub.GetWorkspaceGroup(payload.WorkspaceId))
            .SendAsync(WorkspaceEvents.FolderMoved, payload, cancellationToken);

    public Task FolderDeletedAsync(
        FolderDeletedEvent payload,
        CancellationToken cancellationToken = default) =>
        hubContext.Clients
            .Group(WorkspaceHub.GetWorkspaceGroup(payload.WorkspaceId))
            .SendAsync(WorkspaceEvents.FolderDeleted, payload, cancellationToken);

    public Task ApiRequestCreatedAsync(
        ApiRequestCreatedEvent payload,
        CancellationToken cancellationToken = default) =>
        hubContext.Clients
            .Group(WorkspaceHub.GetWorkspaceGroup(payload.WorkspaceId))
            .SendAsync(WorkspaceEvents.RequestCreated, payload, cancellationToken);

    public Task ApiRequestUpdatedAsync(
        ApiRequestUpdatedEvent payload,
        CancellationToken cancellationToken = default) =>
        hubContext.Clients
            .Group(WorkspaceHub.GetWorkspaceGroup(payload.WorkspaceId))
            .SendAsync(WorkspaceEvents.RequestUpdated, payload, cancellationToken);

    public Task ApiRequestDeletedAsync(
        ApiRequestDeletedEvent payload,
        CancellationToken cancellationToken = default) =>
        hubContext.Clients
            .Group(WorkspaceHub.GetWorkspaceGroup(payload.WorkspaceId))
            .SendAsync(WorkspaceEvents.RequestDeleted, payload, cancellationToken);

    public Task ApiRequestMovedAsync(
        ApiRequestMovedEvent payload,
        CancellationToken cancellationToken = default) =>
        hubContext.Clients
            .Group(WorkspaceHub.GetWorkspaceGroup(payload.WorkspaceId))
            .SendAsync(WorkspaceEvents.RequestMoved, payload, cancellationToken);

    public Task ApiRequestReorderedAsync(
        ApiRequestReorderedEvent payload,
        CancellationToken cancellationToken = default) =>
        hubContext.Clients
            .Group(WorkspaceHub.GetWorkspaceGroup(payload.WorkspaceId))
            .SendAsync(WorkspaceEvents.RequestReordered, payload, cancellationToken);
}
