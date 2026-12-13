export function releaseType(messages) {
  let bump = null;
  for (const message of messages) {
    const header = /^([a-z]+)(?:\([^) \n]+\))?(!)?: \S/.exec(message);
    if (!header) continue;
    if (header[2] || /^BREAKING[ -]CHANGE: \S/m.test(message)) return "major";
    if (header[1] === "feat") bump = "minor";
    if (["fix", "perf"].includes(header[1])) bump ??= "patch";
  }
  return bump;
}
