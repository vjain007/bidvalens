// Makes the captioned video and the picture guide from the running app.
// Start the demo first (start-demo.cmd), then: node scripts/walkthrough.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const app = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(app, "public/guide");
const site = process.env.SITE ?? "http://localhost:4173/";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(10_000);
const guide = page.getByRole("region", { name: "Guide" });
const button = (name) => page.getByRole("button", { name }).first();
const takeMe = guide.getByRole("link", { name: "Take me there" });
const frames = [];

/** Photograph the screen with the thing to press outlined. `keep` puts it in the short picture guide too. */
async function show(caption, target, { seconds = 6, keep = false } = {}) {
  await page.mouse.move(2, 2);
  await page.waitForTimeout(700); // let the new screen settle, or the target may be replaced
  if (target) await target.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const box = target ? await target.boundingBox() : null;
  const jpg = await page.screenshot({ type: "jpeg", quality: 88 });
  frames.push({ caption, box, seconds, keep, src: `data:image/jpeg;base64,${jpg.toString("base64")}` });
}

await page.goto(site);
await show(
  "Government offices buy through tenders. Companies send bids, and officers read hundreds of pages to check them.",
  null,
  { seconds: 7 },
);
await show("Press Start the demo. You need no knowledge of tenders.", button("Start the demo"), { keep: true });
await button("Start the demo").click();
await button("Continue with single sign-on").click();
await show("Choose the evaluation officer, the person who checks the bids.", button(/Evaluation officer$/), {
  keep: true,
});
await button(/Evaluation officer$/).click();
await show(
  "Start with the valves. A refinery needs 2,400 of them, and 36 companies have bid.",
  button("Start: Valves"),
);
await button("Start: Valves").click();
await show(
  "First, confirm the published rules. Nobody can change them later to suit a bidder.",
  button("Confirm all criteria"),
  { keep: true },
);
await button("Confirm all criteria").click();
await takeMe.click();
const clear = button(/^Accept \d+ high-confidence/);
await show("The AI has read every bid. Accept the results it was very sure about, all at once.", clear, { keep: true });
page.once("dialog", (d) => d.accept());
await clear.click();
await takeMe.click();
const send = button(/^Send/);
await show("This company left out a year of accounts. A letter is ready, so press Send.", send);
await send.click();
await button("Simulate the bidder's reply").click();
await takeMe.click();
await show("The missing paper arrived. Look at the marked place, then accept.", button(/^Accept: /));
await button(/^Accept: /).click();
await takeMe.click();
await page.getByTestId("highlight").first().waitFor();
await show(
  "Now a judgement. The tender asks for steel valves, and this company supplied iron. The AI leaves it to you.",
  page.getByTestId("highlight").last(),
  { seconds: 8, keep: true },
);
await page.getByLabel("Does not meet", { exact: true }).check();
await page.getByLabel("Reason (required)").selectOption({ index: 2 });
await show("Choose an answer and a reason, then save. Either answer works here.", button("Save decision"));
await button("Save decision").click();
const rest = button(/^Fill in the other/);
await show(
  "In a real tender an officer decides every unclear check. Here, one button fills in the rest as samples.",
  rest,
  { seconds: 7, keep: true },
);
await rest.click();
await page.getByTestId("samples").waitFor();
const chair = guide.getByRole("button", { name: /^Sign in as the/ });
await show("Only the committee chair can approve. Press this button and switch to the chair.", chair, { keep: true });
await chair.click();
await button(/Committee chair$/).click();
await show("The chair approves the result. Only then can prices be opened.", button("Approve technical report"));
await button("Approve technical report").click();
await show("Open the prices of the companies that qualified. The others stay sealed.", button(/^Open \d+ price/));
await button(/^Open \d+ price/).click();
const order = page.getByRole("heading", { name: "Recommended order" });
await order.waitFor();
await order.evaluate((h) => h.scrollIntoView({ block: "start" }));
await page.evaluate(() => scrollBy(0, -20));
await show("See who wins, how much each supplies and why. Every step is kept in the log.", null, {
  seconds: 8,
  keep: true,
});
await page.goto(new URL("accuracy/", site).href);
await page.getByTestId("tile").first().waitFor();
await show("Want to know how far to trust it? The accuracy page shows its score and every mistake.", null, {
  seconds: 7,
});

/** Chrome writes only the first part's length in the header, so players would show 21 seconds. Write the full one. */
function setLength(mp4, seconds) {
  for (const box of ["mvhd", "tkhd", "mdhd"]) {
    const at = mp4.indexOf(box) + 4;
    if (at < 4 || mp4[at] !== 1) throw new Error(`Unexpected ${box} in the recording`);
    const scale = box === "mdhd" ? mp4.readUInt32BE(at + 20) : mp4.readUInt32BE(mp4.indexOf("mvhd") + 24);
    mp4.writeBigUInt64BE(BigInt(Math.round(seconds * scale)), at + (box === "tkhd" ? 28 : 24));
  }
  return mp4;
}

const LOOK = `<style>body{margin:0;font-family:"Noto Sans","Segoe UI",sans-serif;color:#17212f}</style>`;

// The video: Chrome draws each picture with its caption and records the result.
const studio = await browser.newPage();
await studio.setContent(`${LOOK}<canvas width="1280" height="816"></canvas>`);
const { type, data, length } = await studio.evaluate(async (all) => {
  const canvas = document.querySelector("canvas");
  const c = canvas.getContext("2d");
  const pictures = await Promise.all(
    all.map(async (f) => {
      const i = new Image();
      i.src = f.src;
      await i.decode();
      return i;
    }),
  );
  const lines = (text) => {
    const found = [""];
    for (const word of text.split(" ")) {
      const next = `${found.at(-1)} ${word}`.trim();
      if (c.measureText(next).width > 1200) found.push(word);
      else found[found.length - 1] = next;
    }
    return found;
  };
  const draw = (n, elapsed) => {
    const f = all[n];
    c.fillStyle = "#17212f";
    c.fillRect(0, 0, 1280, 816);
    c.drawImage(pictures[n], 0, 0, 1280, 720);
    if (f.box && elapsed > 0.8) {
      c.strokeStyle = "#e08a00";
      c.lineWidth = 5;
      c.strokeRect(f.box.x - 7, f.box.y - 7, f.box.width + 14, f.box.height + 14);
    }
    c.fillStyle = "#fff";
    c.font = '600 25px "Segoe UI", sans-serif';
    c.textAlign = "center";
    const text = lines(f.caption);
    text.forEach((t, i) => c.fillText(t, 640, 777 + (i - (text.length - 1) / 2) * 34));
  };
  const type = ["video/mp4;codecs=avc1.640028", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
  const recorder = new MediaRecorder(canvas.captureStream(2), { mimeType: type, videoBitsPerSecond: 280_000 });
  const chunks = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);
  draw(0, 0);
  recorder.start(1000);
  for (let n = 0; n < all.length; n++) {
    const from = performance.now();
    for (;;) {
      const elapsed = (performance.now() - from) / 1000;
      if (elapsed >= all[n].seconds) break;
      draw(n, elapsed);
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  await new Promise((r) => {
    recorder.onstop = r;
    recorder.stop();
  });
  const file = new Blob(chunks, { type });
  const video = document.createElement("video");
  video.src = URL.createObjectURL(file);
  await new Promise((r) => (video.onloadedmetadata = r));
  video.currentTime = 1e6; // going to the end makes the browser work out the real length
  await new Promise((r) => (video.onseeked = r));
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { type, data: btoa(text), length: video.duration };
}, frames);
if (!type.includes("mp4")) throw new Error("This Chrome cannot record MP4. Update it and try again.");
writeFileSync(join(out, "walkthrough.mp4"), setLength(Buffer.from(data, "base64"), length));

// The picture guide: one page to send ahead or print.
const mark = (b) =>
  b
    ? `<i style="left:${b.x / 12.8 - 0.6}%;top:${b.y / 7.2 - 1}%;width:${b.width / 12.8 + 1.2}%;height:${b.height / 7.2 + 2}%"></i>`
    : "";
const kept = frames.filter((f) => f.keep);
await studio.setContent(`${LOOK}<style>
  h1{font-size:21px;margin:0}p{margin:4px 0 0;font-size:12.5px}ol{display:grid;grid-template-columns:1fr 1fr;gap:9px 24px;padding:0;margin:12px 0 0;list-style:none}
  li{break-inside:avoid}div{position:relative;border:1px solid #c9ced6}img{display:block;width:100%}i{position:absolute;border:2.5px solid #e08a00;border-radius:2px}b{color:#1c4a82}</style>
  <h1>BidVaLens in ${kept.length} pictures</h1>
  <p>The AI reads company bids for a government office, ordinary code checks them against the rules, and people decide.
  Orange shows where to press or look. Try it at <b>bidvalens-879321992143.asia-south1.run.app</b></p>
  <ol>${kept.map((f, i) => `<li><div><img src="${f.src}">${mark(f.box)}</div><p><b>${i + 1}.</b> ${f.caption}</p></li>`).join("")}</ol>
  <p style="margin-top:10px;color:#5b6573;font-size:10.5px">Concept prototype. Every company, person, document and number is invented.</p>`);
await studio.pdf({
  path: join(out, "picture-guide.pdf"),
  format: "A4",
  printBackground: true,
  margin: { top: "9mm", bottom: "7mm", left: "15mm", right: "15mm" },
});
if (process.env.FRAMES)
  frames.forEach((f, i) =>
    writeFileSync(
      join(process.env.FRAMES, `f${String(i).padStart(2, "0")}.jpg`),
      Buffer.from(f.src.split(",")[1], "base64"),
    ),
  );
await browser.close();
console.log(`${frames.length} scenes, ${frames.reduce((t, f) => t + f.seconds, 0)} seconds, ${type}`);
