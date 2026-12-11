import { readFile, writeFile, mkdir } from "node:fs/promises";
import { build } from "esbuild";

const read = (name) => readFile(name, "utf8");
// Source sections share a single lexical scope. Preserve the initialisation order.
const sections = JSON.parse(await read("src/order.json"));
const source = (
  await Promise.all(sections.map((name) => read("src/" + name + ".js")))
).join("\n");
await mkdir("docs", { recursive: true });
const result = await build({
  stdin: { contents: source, sourcefile: "apex.js", resolveDir: process.cwd() },
  bundle: true,
  minify: true,
  write: false,
  platform: "browser",
});
const license = await read("node_modules/three/LICENSE");
const code = result.outputFiles[0].text;
const css = await read("src/style.css");
const page = await read("src/page.html");
const html = page
  .replace(
    /<link rel="stylesheet" href="style.css"\s*\/?>/,
    () => "<style>" + css + "</style>",
  )
  .replace(
    '<script src="game.js"></script>',
    () => "<script>" + code + "</script>\n<!--" + license + "-->",
  );
if (!html.includes(code) || !html.includes(css))
  throw Error("Template placeholders missing");
await writeFile("docs/index.html", html);
