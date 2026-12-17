/** Crockford Base32 ULID (26 chars). No external dependency. */

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

function encodeTime(ms: number): string {
  let x = ms;
  let out = "";
  for (let i = 0; i < 10; i += 1) {
    out = ALPHABET[x % 32] + out;
    x = Math.floor(x / 32);
  }
  return out;
}

function encodeRandom(bytes: Uint8Array): string {
  // 10 bytes → 80 bits → 16 base32 chars
  let bits = 0;
  let bitCount = 0;
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    bits = (bits << 8) | bytes[i];
    bitCount += 8;
    while (bitCount >= 5) {
      bitCount -= 5;
      out += ALPHABET[(bits >> bitCount) & 31];
    }
  }
  if (bitCount > 0) {
    out += ALPHABET[(bits << (5 - bitCount)) & 31];
  }
  return out.slice(0, 16);
}

function randomBytes(n: number): Uint8Array {
  const arr = new Uint8Array(n);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < n; i += 1) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return arr;
}

/** Generate a new ULID string (time-sortable). */
export function newUlid(): string {
  return encodeTime(Date.now()) + encodeRandom(randomBytes(10));
}

export function isUlidLike(id: string): boolean {
  return /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(id);
}
