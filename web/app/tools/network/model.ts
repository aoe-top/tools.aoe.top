import ipaddr from "ipaddr.js";
import punycode from "punycode/punycode.js";

export function parseAddress(text: string) {
  if (text.includes("%")) return null;
  const lastPart = text.slice(text.lastIndexOf(":") + 1);
  if (lastPart.includes(".") && !ipaddr.IPv4.isValidFourPartDecimal(lastPart))
    return null;
  if (text.includes(":")) {
    return ipaddr.IPv6.isValid(text) ? ipaddr.IPv6.parse(text) : null;
  }
  return ipaddr.IPv4.isValidFourPartDecimal(text)
    ? ipaddr.IPv4.parse(text)
    : null;
}

function fromBytes(bytes: number[]) {
  return bytes.reduce((value, octet) => (value << 8n) | BigInt(octet), 0n);
}

function addressText(value: bigint, size: number) {
  const bytes = Array.from({ length: size }, (_, index) => {
    return Number((value >> BigInt(8 * (size - index - 1))) & 255n);
  });
  return size === 4
    ? ipaddr.fromByteArray(bytes).toString()
    : (ipaddr.fromByteArray(bytes) as ipaddr.IPv6).toRFC5952String();
}

export function calculateSubnet(input: string) {
  const parts = input.trim().split(/\s*\/\s*|\s+/);
  if (parts.length !== 2 || !parts[1]) return null;
  const [address, suffix] = parts;
  const ip = parseAddress(address);
  if (!ip) return null;

  const bytes = ip.toByteArray();
  const bits = bytes.length * 8;
  let prefix = /^\d{1,3}$/.test(suffix) ? Number(suffix) : null;
  if (
    prefix === null &&
    bits === 32 &&
    ipaddr.IPv4.isValidFourPartDecimal(suffix)
  ) {
    prefix = ipaddr.IPv4.parse(suffix).prefixLengthFromSubnetMask();
  }
  if (prefix === null || prefix > bits) return null;

  const count = 1n << BigInt(bits - prefix);
  const hostMask = count - 1n;
  const mask = ((1n << BigInt(bits)) - 1n) ^ hostMask;
  const network = fromBytes(bytes) & mask;
  const last = network | hostMask;
  // IPv4 /31 point-to-point links and /32 routes use the entire address range.
  const reservesEndpoints = bits === 32 && prefix < 31;
  const usableFirst = network + (reservesEndpoints ? 1n : 0n);
  const usableLast = last - (reservesEndpoints ? 1n : 0n);
  const format = (value: bigint) => addressText(value, bytes.length);

  return {
    cidr: `${format(network)}/${prefix}`,
    mask: format(mask),
    network: format(network),
    first: format(network),
    last: format(last),
    count,
    ipv4:
      bits === 32
        ? {
            broadcast: reservesEndpoints ? format(last) : null,
            usableFirst: format(usableFirst),
            usableLast: format(usableLast),
            usableCount: usableLast - usableFirst + 1n,
          }
        : null,
  };
}

export function convertDomain(input: string) {
  const text = input.trim();
  if (!text || text.length > 1024 || /[\s\p{Cc}:/\\@#?%\[\]]/u.test(text))
    return null;
  try {
    const ascii = new URL(`https://${text}/`).hostname;
    const name = ascii.replace(/\.$/, "");
    if (name.length > 253 || parseAddress(name)) return null;
    if (
      !name
        .split(".")
        .every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
    ) {
      return null;
    }
    const unicode = punycode.toUnicode(ascii);
    if (new URL(`https://${unicode}/`).hostname !== ascii) return null;
    return { ascii, unicode };
  } catch {
    return null;
  }
}
