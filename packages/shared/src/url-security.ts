import { lookup } from "node:dns/promises";
import ipaddr from "ipaddr.js";
import { TrackWatchError } from "./errors.js";

const allowedProtocols = new Set(["http:", "https:"]);
const allowedPorts = new Set(["", "80", "443"]);
const metadataHosts = new Set(["169.254.169.254", "metadata.google.internal"]);

export type ResolvedAddress = {
  address: string;
  family: 4 | 6;
};

export type DnsResolver = (hostname: string) => Promise<ResolvedAddress[]>;

export async function defaultResolver(hostname: string): Promise<ResolvedAddress[]> {
  const records = await lookup(hostname, { all: true, verbatim: true });
  return records.map((record) => ({
    address: record.address,
    family: record.family as 4 | 6
  }));
}

export async function assertPublicHttpUrl(rawUrl: string, resolver: DnsResolver = defaultResolver): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new TrackWatchError("INVALID_URL", "URL is not valid", 400);
  }

  if (!allowedProtocols.has(parsed.protocol)) {
    throw new TrackWatchError("URL_PROTOCOL_BLOCKED", "Only HTTP and HTTPS URLs are allowed", 400);
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || hostname === "localhost" || hostname.endsWith(".localhost") || metadataHosts.has(hostname)) {
    throw new TrackWatchError("URL_HOST_BLOCKED", "This host is not allowed", 400);
  }

  if (!allowedPorts.has(parsed.port)) {
    throw new TrackWatchError("URL_PORT_BLOCKED", "Only standard HTTP and HTTPS ports are allowed", 400);
  }

  if (isIpAddress(hostname)) {
    assertPublicAddress(hostname);
    return parsed;
  }

  const addresses = await resolver(hostname);
  if (addresses.length === 0) {
    throw new TrackWatchError("DNS_RESOLUTION_FAILED", "The host did not resolve", 400);
  }

  for (const record of addresses) {
    assertPublicAddress(record.address);
  }

  return parsed;
}

export function assertPublicAddress(address: string): void {
  if (!isIpAddress(address)) {
    throw new TrackWatchError("INVALID_IP_ADDRESS", "Resolved host is invalid", 400);
  }

  const parsed = ipaddr.parse(address);
  const range = parsed.range();
  const blockedRanges = new Set([
    "unspecified",
    "broadcast",
    "multicast",
    "linkLocal",
    "loopback",
    "private",
    "uniqueLocal",
    "ipv4Mapped"
  ]);

  if (blockedRanges.has(range)) {
    throw new TrackWatchError("SSRF_BLOCKED_ADDRESS", "The resolved address is not public", 400);
  }
}

function isIpAddress(value: string): boolean {
  return ipaddr.isValid(value);
}

export function normalizeTrackerUrl(rawUrl: string): string {
  const url = new URL(rawUrl);
  url.hash = "";
  url.username = "";
  url.password = "";
  if ((url.protocol === "http:" && url.port === "80") || (url.protocol === "https:" && url.port === "443")) {
    url.port = "";
  }
  return url.toString();
}
