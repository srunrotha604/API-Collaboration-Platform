using System.Net;
using System.Net.Sockets;
using ApiHub.Api.Modules.Collections.Models;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class PublicOutboundRequestPolicy : IOutboundRequestPolicy
{
    private static readonly string[] BlockedSuffixes =
    [
        ".localhost",
        ".local",
        ".internal",
        ".lan",
        ".home",
        ".test",
        ".invalid"
    ];

    public async Task<ValidatedDestination> ValidateAsync(
        Uri destination,
        CancellationToken cancellationToken = default)
    {
        if (!destination.IsAbsoluteUri ||
            (destination.Scheme != Uri.UriSchemeHttp &&
             destination.Scheme != Uri.UriSchemeHttps))
        {
            throw new OutboundRequestBlockedException(
                "Only HTTP and HTTPS URLs are allowed.");
        }

        if (!string.IsNullOrEmpty(destination.UserInfo))
        {
            throw new OutboundRequestBlockedException(
                "Embedded URL credentials are not allowed.");
        }

        var host = destination.IdnHost.TrimEnd('.');

        if (string.IsNullOrWhiteSpace(host) ||
            !host.Contains('.') ||
            BlockedSuffixes.Any(suffix =>
                host.EndsWith(
                    suffix,
                    StringComparison.OrdinalIgnoreCase)))
        {
            throw new OutboundRequestBlockedException(
                "Internal hostnames are not allowed.");
        }

        IPAddress[] addresses;

        if (IPAddress.TryParse(host, out var literalAddress))
        {
            addresses = [literalAddress];
        }
        else
        {
            try
            {
                addresses = await Dns.GetHostAddressesAsync(
                    host,
                    cancellationToken);
            }
            catch (SocketException)
            {
                throw new OutboundRequestBlockedException(
                    "The destination hostname could not be resolved.");
            }
        }

        if (addresses.Length == 0 ||
            addresses.Any(IsPrivateOrReserved))
        {
            throw new OutboundRequestBlockedException(
                "The destination resolves to a private or reserved IP address.");
        }

        return new ValidatedDestination(
            destination,
            addresses);
    }

    private static bool IsPrivateOrReserved(IPAddress address)
    {
        if (address.IsIPv4MappedToIPv6)
            address = address.MapToIPv4();

        if (IPAddress.IsLoopback(address) ||
            address.Equals(IPAddress.Any) ||
            address.Equals(IPAddress.IPv6Any) ||
            address.Equals(IPAddress.None) ||
            address.Equals(IPAddress.IPv6None))
        {
            return true;
        }

        var bytes = address.GetAddressBytes();

        if (address.AddressFamily == AddressFamily.InterNetwork)
        {
            return IsInRange(bytes, [10, 0, 0, 0], 8) ||
                   IsInRange(bytes, [100, 64, 0, 0], 10) ||
                   IsInRange(bytes, [127, 0, 0, 0], 8) ||
                   IsInRange(bytes, [169, 254, 0, 0], 16) ||
                   IsInRange(bytes, [172, 16, 0, 0], 12) ||
                   IsInRange(bytes, [192, 0, 0, 0], 24) ||
                   IsInRange(bytes, [192, 0, 2, 0], 24) ||
                   IsInRange(bytes, [192, 88, 99, 0], 24) ||
                   IsInRange(bytes, [192, 168, 0, 0], 16) ||
                   IsInRange(bytes, [198, 18, 0, 0], 15) ||
                   IsInRange(bytes, [198, 51, 100, 0], 24) ||
                   IsInRange(bytes, [203, 0, 113, 0], 24) ||
                   IsInRange(bytes, [224, 0, 0, 0], 4) ||
                   IsInRange(bytes, [240, 0, 0, 0], 4);
        }

        if (address.AddressFamily == AddressFamily.InterNetworkV6)
        {
            return address.IsIPv6LinkLocal ||
                   address.IsIPv6SiteLocal ||
                   address.IsIPv6Multicast ||
                   IsInRange(bytes, [0xfc], 7) ||
                   IsInRange(bytes, [0x20, 0x01, 0x0d, 0xb8], 32) ||
                   IsInRange(bytes, [0x20, 0x01, 0x00], 23);
        }

        return true;
    }

    private static bool IsInRange(
        byte[] address,
        byte[] network,
        int prefixLength)
    {
        var fullBytes = prefixLength / 8;
        var remainingBits = prefixLength % 8;

        for (var i = 0; i < fullBytes; i++)
        {
            if (address[i] != network[i])
                return false;
        }

        if (remainingBits == 0)
            return true;

        var mask = (byte)(0xFF << (8 - remainingBits));

        return (address[fullBytes] & mask) ==
               (network[fullBytes] & mask);
    }
}
