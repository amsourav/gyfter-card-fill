import { expect, test } from "bun:test";
import { submit } from "./store.mjs";

const published = {
  publishedItemRevisionStatus: { state: "PUBLISHED", distributionChannels: [{ crxVersion: "2.2.0" }] },
};

test("submit only after asynchronous upload succeeds", async () => {
  const responses = [published, { uploadState: "IN_PROGRESS" },
    { lastAsyncUploadState: "SUCCEEDED" }, { state: "PENDING_REVIEW" }];
  const calls = [];
  const result = await submit("2.2.1", async action => {
    calls.push(action);
    return responses.shift();
  }, 0);
  expect(calls).toEqual(["fetchStatus", "upload", "fetchStatus", "publish"]);
  expect(result).toBe("PENDING_REVIEW");
});

test("an existing submission or published version is not uploaded again", async () => {
  expect(await submit("2.2.0", async () => published)).toBe("PUBLISHED");
  const pending = { submittedItemRevisionStatus: { state: "PENDING_REVIEW",
    distributionChannels: [{ crxVersion: "2.2.1" }] } };
  expect(await submit("2.2.1", async () => pending)).toBe("PENDING_REVIEW");
  await expect(submit("2.2.2", async () => pending)).rejects.toThrow("pending");
});

test("a failed or mismatched upload cannot be published", async () => {
  for (const upload of [{ uploadState: "FAILED" }, { uploadState: "SUCCEEDED", crxVersion: "2.2.4" }]) {
    const responses = [published, upload];
    await expect(submit("2.2.1", async () => responses.shift())).rejects.toThrow("Upload");
  }
});
