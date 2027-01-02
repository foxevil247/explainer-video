// Renders the film in resumable segments, scores it and muxes. node projects/flood-elevator/render.mjs <workdir> <out.mp4> [jobs=3] [aspect=16:9] [segment,segment…]
// --score <workdir> only exports the cue sheet and synthesises the soundtrack.
import { spawn, execFileSync } from "node:child_process"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, "../.."), FPS = 24, TOTAL = 360, SEG = 15, args = process.argv.slice(2);
if (args[0] === "--seg") {
  const { renderExplainer } = await import(root + "/core/render/render-video.mjs"), i = +args[1], f = `${args[2]}/seg${String(i).padStart(2, "0")}`;
  await renderExplainer({ target: "projects/flood-elevator/movie.html", aspect: args[3], fps: FPS, startTime: i * SEG, duration: SEG, outMp4: f + ".part.mp4" }); fs.renameSync(f + ".part.mp4", f + ".mp4"); process.exit(0);
}
const only = args[0] === "--score", work = path.resolve(args[only ? 1 : 0]), out = args[1], jobs = +(args[2] || 3), aspect = args[3] || "16:9", N = TOTAL / SEG; fs.mkdirSync(work, { recursive: true });
async function score() {
  const { startStaticServer } = await import(root + "/core/render/server.mjs"), { launchHeadlessBrowser } = await import(root + "/core/render/browser.mjs");
  const srv = await startStaticServer({ rootDir: root }), br = await launchHeadlessBrowser(), p = await br.newPage(); await p.goto(`${srv.baseUrl}/projects/flood-elevator/movie.html?capture=1`); await p.waitForFunction(() => window.READY === true, null, { timeout: 60000 });
  fs.writeFileSync(`${work}/score.json`, JSON.stringify(await p.evaluate(() => ({ ...window.SCORE, shots: window.SHOT_INFO })))); await br.close(); srv.close?.();
  execFileSync("python3", [`${here}/score.py`, `${work}/score.json`, `${work}/score.wav`], { stdio: "inherit" });
}
await score(); if (only) process.exit(0);
const todo = (args[4] ? args[4].split(",").map(Number) : Array.from({ length: N }, (_, i) => i)).filter(i => args[4] || !fs.existsSync(`${work}/seg${String(i).padStart(2, "0")}.mp4`));
const run = i => new Promise((ok, no) => { const t = Date.now(); spawn(process.execPath, [fileURLToPath(import.meta.url), "--seg", i, work, aspect], { stdio: ["ignore", "ignore", "inherit"] }).on("exit", c => { console.log(`segment ${i} ${c ? "FAILED" : "ok"} ${Math.round((Date.now() - t) / 1000)}s`); c ? no(new Error("segment " + i)) : ok(); }); });
await Promise.all(Array.from({ length: jobs }, async () => { while (todo.length) await run(todo.shift()); }));
fs.writeFileSync(`${work}/list.txt`, Array.from({ length: N }, (_, i) => `file '${work}/seg${String(i).padStart(2, "0")}.mp4'`).join("\n"));
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${work}/list.txt`, "-i", `${work}/score.wav`, "-af", "loudnorm=I=-14:TP=-1.5:LRA=14,aresample=48000", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", String(TOTAL), "-movflags", "+faststart", out], { stdio: "inherit" });
console.log("wrote", out); process.exit(0);
