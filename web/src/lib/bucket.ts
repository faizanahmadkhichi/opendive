import { createHash, createHmac } from "node:crypto";

/**
 * The private Cloudflare R2 bucket the installers are in. GitHub puts them there when a version tag is
 * pushed (.github/workflows/release.yml), and only this server reads them: a buyer gets a file
 * through it, and never an address of the bucket.
 */
export interface Bucket {
  /** The names of the files in it. Rejects when the bucket cannot be read. */
  list(): Promise<string[]>;
  /** One file, to pass on as it arrives. Rejects when the bucket cannot be read. */
  open(file: string): Promise<{ body: ReadableStream; size: string | null }>;
}

export interface BucketKey {
  id: string;
  secret: string;
}

/** For how many seconds a signed address works. It is used at once. */
const EXPIRES = 60;
/** How long the bucket may take to start answering. */
const TIMEOUT_MS = 10_000;

const hmac = (key: string | Buffer, value: string) => createHmac("sha256", key).update(value).digest();
/** As the signature wants it: these four are left alone by encodeURIComponent, with "'". */
const encode = (value: string) => encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** The address with a signature in it that allows one GET of it: AWS Signature Version 4, which R2 reads too. */
export function signed(address: string, key: BucketKey, { now = new Date(), region = "auto", expires = EXPIRES } = {}): string {
  const url = new URL(address);
  const time = now.toISOString().replace(/[-:]|\.\d+/g, "");
  const scope = `${time.slice(0, 8)}/${region}/s3/aws4_request`;
  const query = [
    ...url.searchParams,
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${key.id}/${scope}`],
    ["X-Amz-Date", time],
    ["X-Amz-Expires", String(expires)],
    ["X-Amz-SignedHeaders", "host"],
  ]
    .map(([name, value]) => `${encode(name)}=${encode(value)}`)
    .sort()
    .join("&");
  const request = ["GET", url.pathname, query, `host:${url.host}`, "", "host", "UNSIGNED-PAYLOAD"].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", time, scope, createHash("sha256").update(request).digest("hex")].join("\n");
  const signingKey = [region, "s3", "aws4_request"].reduce<Buffer>(hmac, hmac(`AWS4${key.secret}`, time.slice(0, 8)));
  return `${url.origin}${url.pathname}?${query}&X-Amz-Signature=${hmac(signingKey, toSign).toString("hex")}`;
}

/** The bucket called `name` at R2's `endpoint`, over the network. `send` is the way out, so a test can stand in for it. */
export function bucket(endpoint: string, name: string, key: BucketKey, send: typeof fetch = fetch): Bucket {
  const root = `${endpoint.replace(/\/+$/, "")}/${name}`;
  async function get(address: string) {
    // The time is for the answer to start. A large file may take longer than that to arrive.
    const late = new AbortController();
    const timer = setTimeout(() => late.abort(), TIMEOUT_MS);
    try {
      const response = await send(signed(address, key), { cache: "no-store", signal: late.signal });
      if (!response.ok || !response.body) throw new Error(`The installers' bucket answered ${response.status}`);
      return response;
    } finally {
      clearTimeout(timer);
    }
  }
  return {
    async list() {
      const answer = await (await get(`${root}?list-type=2`)).text();
      return [...answer.matchAll(/<Key>([^<]*)<\/Key>/g)].map(([, file]) => file);
    },
    async open(file) {
      const response = await get(`${root}/${encode(file)}`);
      return { body: response.body!, size: response.headers.get("Content-Length") };
    },
  };
}

/**
 * The same bucket, with its list remembered for `keepMs`: anyone may ask for the newest version, and
 * each look at the list is counted by R2. When it cannot be read, the last list is used until it can.
 */
export function remembered(of: Bucket, keepMs: number, clock: () => number = Date.now): Bucket {
  let files: Promise<string[]> = Promise.resolve([]);
  let readAt = -Infinity;
  return {
    open: of.open,
    list() {
      if (clock() - readAt >= keepMs) {
        readAt = clock();
        const before = files;
        files = of.list().catch((failure: unknown) => {
          console.error("The list of installers could not be read:", failure);
          return before;
        });
      }
      return files;
    },
  };
}
