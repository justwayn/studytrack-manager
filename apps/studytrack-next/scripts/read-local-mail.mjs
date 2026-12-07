import { get } from "node:http";
import { resolve } from "node:path";

const [address, port = "3000"] = process.argv.slice(2);
if (!address || !/^\d{1,5}$/.test(port)) {
  console.error("Usage: npm run mail:next -- email@example.invalid [dev-port]");
  process.exit(1);
}

get({ socketPath: resolve(".studytrack-dev", `mail-${port}.sock`), path: "/?address=" + encodeURIComponent(address) }, (response) => {
  let body = "";
  response.on("data", (data) => { body += data; });
  response.on("end", () => {
    if (response.statusCode !== 200) {
      console.error("No current verification message for this address. Confirm the address or resend the code.");
      process.exitCode = 1;
      return;
    }
    console.log(JSON.parse(body).code);
  });
}).on("error", () => {
  console.error("The private inbox is unavailable. Start npm run dev:next without --smtp and use its port.");
  process.exitCode = 1;
});
