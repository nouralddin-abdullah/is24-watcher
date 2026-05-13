import { Session, initTLS } from "node-tls-client";
await initTLS();
import { readFileSync } from "node:fs";

const reauth = JSON.parse(readFileSync("../../reauth.json", "utf8"));
const cookieHeader = reauth.cookies.map(c => `${c.name}=${c.value}`).join("; ");

const session = new Session({
  clientIdentifier: "chrome_131",
  rejectUnauthorized: false,
});

try {
  const res = await session.get("https://www.immobilienscout24.de/Suche/de/berlin/berlin/wohnung-mieten?price=59.0-499.0&pricetype=rentpermonth&sorting=2&pagesize=5", {
    headers: {
      "accept": "application/json",
      "accept-language": "de-DE,de;q=0.9,en;q=0.8",
      "user-agent": reauth.userAgent,
      "referer": "https://www.immobilienscout24.de/",
      "cookie": cookieHeader,
    },
  });
  const text = await res.text();
  console.log("HTTP", res.status);
  console.log("first 300 chars:", text.slice(0, 300));
} finally {
  await session.close();
}
