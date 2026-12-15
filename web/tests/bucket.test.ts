import { expect, test, vi } from "vitest";
import { type Bucket, bucket, remembered, signed } from "../src/lib/bucket";

const KEY = { id: "AKIAIOSFODNN7EXAMPLE", secret: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY" };
/** With a slash at its end, as it may be pasted. */
const ENDPOINT = "https://me.r2.cloudflarestorage.com/";

/** A stand-in for the network: what was asked for, and one answer to all of it. */
function network(answer: () => Response) {
  const asked: URL[] = [];
  const send = (async (address: string) => {
    asked.push(new URL(address));
    return answer();
  }) as typeof fetch;
  return { asked, send };
}

test("an address is signed as in the example of the AWS documentation", () => {
  const url = signed("https://examplebucket.s3.amazonaws.com/test.txt", KEY, { now: new Date("2013-05-24T00:00:00Z"), region: "us-east-1", expires: 86400 });
  expect(new URL(url).searchParams.get("X-Amz-Signature")).toBe("aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404");
});

test("the files of the bucket are listed and opened, with a signature and without the secret", async () => {
  const listing = network(() => new Response("<ListBucketResult><Contents><Key>a_1.0.0.msi</Key></Contents><Contents><Key>b_1.0.0.dmg</Key></Contents></ListBucketResult>"));
  expect(await bucket(ENDPOINT, "installers", KEY, listing.send).list()).toEqual(["a_1.0.0.msi", "b_1.0.0.dmg"]);

  const file = network(() => new Response("bytes", { headers: { "Content-Length": "5" } }));
  const { body, size } = await bucket(ENDPOINT, "installers", KEY, file.send).open("a 1.0.0.msi");
  expect([await new Response(body).text(), size]).toEqual(["bytes", "5"]);

  expect(listing.asked[0].origin + listing.asked[0].pathname).toBe("https://me.r2.cloudflarestorage.com/installers");
  expect(file.asked[0].pathname).toBe("/installers/a%201.0.0.msi");
  for (const url of [...listing.asked, ...file.asked]) {
    expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
    expect(url.href).not.toContain(encodeURIComponent(KEY.secret));
  }
});

test("a refusal is not taken for a file", async () => {
  const { send } = network(() => new Response("<Error/>", { status: 403 }));
  await expect(bucket(ENDPOINT, "installers", KEY, send).open("a.msi")).rejects.toThrow("403");
});

test("the list is read once in a while, and the last one stands in when it cannot be read", async () => {
  let now = 0;
  let files: string[] | null = ["a_1.0.0.msi"];
  let reads = 0;
  const source: Bucket = {
    list: async () => {
      reads++;
      if (!files) throw new Error("away");
      return files;
    },
    open: () => Promise.reject(new Error("not asked for here")),
  };
  const kept = remembered(source, 1000, () => now);
  await kept.list();
  files = ["a_1.0.0.msi", "a_1.1.0.msi"];
  expect(await kept.list()).toEqual(["a_1.0.0.msi"]);
  expect(reads).toBe(1);

  now = 1000;
  expect(await kept.list()).toEqual(files);

  const complaint = vi.spyOn(console, "error").mockImplementation(() => {});
  [now, files] = [2000, null];
  expect(await kept.list()).toEqual(["a_1.0.0.msi", "a_1.1.0.msi"]);
  expect(complaint).toHaveBeenCalledOnce();
  complaint.mockRestore();
});
