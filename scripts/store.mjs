import { $ } from "bun";
import { setTimeout as delay } from "node:timers/promises";

export async function submit(version, request, interval = 5000) {
  const status = await request("fetchStatus");
  const pending = status.submittedItemRevisionStatus;
  const published = status.publishedItemRevisionStatus;
  for (const revision of [pending, published]) {
    if (revision?.distributionChannels?.some(channel => channel.crxVersion === version)) {
      if (["PUBLISHED", "PENDING_REVIEW", "STAGED"].includes(revision.state)) return revision.state;
      throw new Error(`Review version ${version} in the dashboard: ${revision.state}`);
    }
  }
  if (pending || status.lastAsyncUploadState === "IN_PROGRESS") {
    throw new Error("Another submission or upload is pending.");
  }
  if (!published || status.takenDown) throw new Error("Complete the initial publication in the dashboard.");

  const upload = await request("upload");
  let state = upload.uploadState;
  for (let attempt = 0; state === "IN_PROGRESS" && attempt < 36; attempt++) {
    await delay(interval);
    state = (await request("fetchStatus")).lastAsyncUploadState;
  }
  if (state !== "SUCCEEDED" || (upload.crxVersion && upload.crxVersion !== version)) {
    throw new Error(`Upload verification failed: ${state}, version ${upload.crxVersion ?? "unknown"}`);
  }
  const result = await request("publish");
  if (!["PUBLISHED", "PENDING_REVIEW", "STAGED"].includes(result.state)) {
    throw new Error(`Unexpected submission state: ${result.state}`);
  }
  return result.state;
}

if (import.meta.main) {
  const { CWS_ITEM_ID: item, CWS_PUBLISHER_ID: publisher, ACCESS_TOKEN: token, TAG: tag } = process.env;
  if (!/^[a-p]{32}$/.test(item ?? "") || !/^[\w-]+$/.test(publisher ?? "") || !token) {
    throw new Error("Missing or invalid Chrome Web Store configuration.");
  }
  const archive = "chrome-web-store.zip";
  const manifest = JSON.parse(await $`unzip -p ${archive} manifest.json`.text());
  if (`v${manifest.version}` !== tag || manifest.key || manifest.name !== "Card Autofill") {
    throw new Error("Store package does not match this release.");
  }
  const path = `/v2/publishers/${publisher}/items/${item}`;
  const state = await submit(manifest.version, async action => {
    const upload = action === "upload";
    const url = `https://chromewebstore.googleapis.com${upload ? "/upload" : ""}${path}:${action}`;
    const response = await fetch(url, {
      method: action === "fetchStatus" ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": upload ? "application/zip" : "application/json",
      },
      body: upload ? Bun.file(archive) : action === "publish" ? '{"blockOnWarnings":true}' : undefined,
      signal: AbortSignal.timeout(60000),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(`${action}: ${response.status} ${data.error?.message ?? ""}`);
    return data;
  });
  console.log(`Chrome Web Store ${tag}: ${state}`);
}
