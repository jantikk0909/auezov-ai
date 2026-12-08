import { networkInterfaces } from "node:os";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  const host = request.headers.get("host");
  if (!host || !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host)) {
    return NextResponse.json({ origin: null });
  }

  const addresses = Object.entries(networkInterfaces())
    .filter(([name]) => !/loopback|virtual|vethernet|vpn|wsl|bluetooth|docker/i.test(name))
    .flatMap(([, interfaces]) => interfaces || []);
  const ipv4 = addresses.find(({ address, internal, family }) =>
    family === "IPv4" && !internal && /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(address)
  );
  const origin = new URL("http://" + host);

  if (!ipv4) {
    return NextResponse.json({ origin: null });
  }
  origin.hostname = ipv4.address;
  return NextResponse.json({ origin: origin.origin });
}
