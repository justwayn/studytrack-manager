// Used only by the Google integration test process.
const originalFetch = globalThis.fetch;
globalThis.fetch = (input, options) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (["https://oauth2.googleapis.com/token", "https://www.googleapis.com/oauth2/v3/certs"].includes(url.href)) {
    const port = process.env.STUDYTRACK_GOOGLE_FIXTURE_PORT;
    if (!port) throw new Error("Missing Google fixture.");
    return originalFetch("http://127.0.0.1:" + port + url.pathname, options);
  }
  if (url.hostname.endsWith("googleapis.com") || url.hostname === "accounts.google.com") {
    throw new Error("External Google requests are disabled in the fixture.");
  }
  return originalFetch(input, options);
};
