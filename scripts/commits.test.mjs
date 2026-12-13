import { expect, test } from "bun:test";
import { releaseType } from "./commits.mjs";

test("only release-worthy commits change the version", () => {
  expect(releaseType(["docs: install", "Merge branch 'main'", "chore(release): v2.1.0"])).toBeNull();
  expect(releaseType(["fix(firefox): restore settings"])).toBe("patch");
  expect(releaseType(["perf: cache icons"])).toBe("patch");
});

test("one release uses the highest bump across commits", () => {
  expect(releaseType(["feat(ui): new picker", "fix: icon"])).toBe("minor");
  expect(releaseType(["feat: picker", "refactor(core)!: replace format"])).toBe("major");
  expect(releaseType(["fix: migrate\n\nBREAKING CHANGE: remove old vault format"])).toBe("major");
  expect(releaseType(["feat!: rename"])).toBe("major");
});
