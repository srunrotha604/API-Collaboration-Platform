using System.Net;
using System.Net.Sockets;
using ApiHub.Api.Modules.Collections.Models;

namespace ApiHub.Api.Modules.Collections.Services;

public static class PinnedHttpConnection
{
    public static async ValueTask<Stream> ConnectAsync(
        SocketsHttpConnectionContext context,
        CancellationToken cancellationToken,
        ValidatedDestination destination)
    {
        var requestedHost = context.DnsEndPoint.Host;

        if (!string.Equals(
            requestedHost,
            destination.OriginalUri.IdnHost,
            StringComparison.OrdinalIgnoreCase))
        {
            throw new HttpRequestException(
                "Connection hostname does not match the validated destination.");
        }

        Exception? lastException = null;

        foreach (var address in destination.Addresses)
        {
            cancellationToken.ThrowIfCancellationRequested();

            var socket = new Socket(
                address.AddressFamily,
                SocketType.Stream,
                ProtocolType.Tcp);

            try
            {
                await socket.ConnectAsync(
                    new IPEndPoint(address, context.DnsEndPoint.Port),
                    cancellationToken);

                return new NetworkStream(
                    socket,
                    ownsSocket: true);
            }
            catch (Exception ex)
            {
                socket.Dispose();
                lastException = ex;
            }
        }

        throw new HttpRequestException(
            "Unable to connect to a validated destination address.",
            lastException);
    }
}
