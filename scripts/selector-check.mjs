// ccfolayer セレクタ照合（GitHub Actions 用）
// ココフォリアのテスト部屋をヘッドレスの Chromium で開き、このリポジトリの CSS に書かれた
// セレクタが今のページで何個の要素に当たるかを数える。結果は selector-check-result.json と
// スクリーンショット（CSS を当てた状態）に保存する。
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import { checkStatus, checkChat, checkZatsudan } from "./visual-checks.mjs";

// テスト部屋の URL は公開リポジトリに書かず、リポジトリの Secret「CCFOLIA_ROOM」から渡す
const ROOM = process.env.CCFOLIA_ROOM;
if (!ROOM) {
  console.log("::error::Secret CCFOLIA_ROOM（テスト部屋の URL）が設定されていません。");
  process.exit(1);
}
const FILES = {
  status: "status/ccfolayer-status-001.css",
  chat: "chat/ccfolayer-chat-001.css",
  zatsudan: "chat/ccfolayer-chat-zatsudan-001.css",
};
// 部屋の状態や MUI の版によっては0件でも正常なもの
const OPTIONAL = [
  ".MuiPaper-elevation1", ".MuiSnackbar-root", ".MuiDialog-root", '[color="secondary"]',
  ".MuiTypography-colorPrimary", ".MuiTypography-colorSecondary", ".MuiTypography-colorTextSecondary",
  ".css-1l6qhgm", ".css-ucj12", ".css-1j13mke", "hr", "body",
  ".MuiBadge-badge.MuiBadge-invisible",
];
// キャラごとの調整ブロック（画像URLで当てるもの）は利用者が書き換える前提なので照合しない
// 最後の発言のアイコン画像は、最後がステータス変更などのシステムメッセージ（アイコンなし）だと0件になる
// 画像のない発言だけに当てる指定も、部屋に画像のない発言がないと0件になる
const isOptional = sel => OPTIONAL.some(o => sel === o || sel.endsWith(" " + o)) || sel.includes("img[src*=")
  || (sel.includes("last-child") && /\bimg\b/.test(sel));

const strip = s => s.replace(/::?(before|after)\b/g, "").trim();
const selectorsOf = css => {
  const out = new Set();
  css = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@import[^;]+;/g, "")
           .replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
  for (const m of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
    for (const s of m[1].split(",")) { const t = strip(s); if (t && t !== ":root") out.add(t); }
  }
  return [...out];
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, locale: "ja-JP" });
page.on("dialog", d => d.dismiss().catch(() => {}));
await page.goto(ROOM, { waitUntil: "domcontentloaded", timeout: 90_000 });
let loaded = true;
try {
  await page.waitForSelector(".MuiBadge-root", { timeout: 90_000 });
  await page.waitForTimeout(8_000); // チャットや残りの描画を待つ
} catch {
  loaded = false;
}

const version = ((await page.title()).match(/CCFOLIA\s+([\d.]+)/) || [])[1] || null;
const rows = [];
for (const [file, path] of Object.entries(FILES)) {
  const sels = selectorsOf(readFileSync(path, "utf8"));
  const counts = await page.evaluate(list => list.map(sel => {
    try { return document.querySelectorAll(sel).length; } catch { return "invalid"; }
  }), sels);
  sels.forEach((sel, i) => rows.push({ file, sel, count: counts[i], optional: isOptional(sel) }));
}
const broken = loaded
  ? rows.filter(r => (r.count === 0 || r.count === "invalid") && !r.optional).map(r => `${r.file}: ${r.sel}`)
  : [];

// 見た目チェック: CSS を1ファイルずつ当てた画面で、寸法と位置が設定どおりかを測る
const VISUAL = { status: checkStatus, chat: checkChat, zatsudan: checkZatsudan };
const visual = [];
if (loaded) {
  await page.close();
  for (const [file, path] of Object.entries(FILES)) {
    const p = await browser.newPage({ viewport: { width: 1400, height: 900 }, locale: "ja-JP" });
    p.on("dialog", d => d.dismiss().catch(() => {}));
    try {
      await p.goto(ROOM, { waitUntil: "domcontentloaded", timeout: 90_000 });
      await p.waitForSelector(".MuiBadge-root", { timeout: 90_000 });
      await p.waitForTimeout(5_000);
      await p.addStyleTag({ content: readFileSync(path, "utf8") });
      await p.waitForTimeout(3_000);
      for (const problem of await p.evaluate(VISUAL[file])) visual.push(`${file}: ${problem}`);
      // スクリーンショットは見やすさのため、背景を暗くしてチャットのフェードを止めた状態で撮る
      await p.addStyleTag({ content: "html{background:#3a3f4b !important} *{animation-delay:-1s !important;animation-play-state:paused !important}" });
      await p.waitForTimeout(500);
      await p.screenshot({ path: `visual-${file}.png` });
    } catch (e) {
      visual.push(`${file}: 見た目チェックを実行できなかった（${e.message.split("\n")[0]}）`);
    }
    await p.close();
  }
}
await browser.close();

const result = { checked_at: new Date().toISOString(), loaded, version, broken, visual, rows };
writeFileSync("selector-check-result.json", JSON.stringify(result, null, 2));

const lines = [
  `## ccfolayer セレクタ照合`,
  ``,
  `- ココフォリア: ${version ?? "不明"}`,
  `- 部屋の読み込み: ${loaded ? "OK" : "失敗（キャラ駒が表示されなかった）"}`,
  `- 当たらなかったセレクタ: ${loaded ? broken.length : "未確認"}`,
  ...broken.map(b => `  - \`${b}\``),
  `- 見た目の問題: ${loaded ? visual.length : "未確認"}`,
  ...visual.map(v => `  - ${v}`),
];
if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n", { flag: "a" });
console.log(lines.join("\n"));
// PR やチェック結果の画面に出す注釈
if (!loaded) console.log("::error::テスト部屋の読み込みに失敗しました（キャラ駒が表示されませんでした）");
for (const b of broken) console.log(`::warning::当たらないセレクタ ${b}`);
for (const v of visual) console.log(`::warning::見た目 ${v}`);
console.log(`::notice::ココフォリア ${version ?? "不明"} / 照合 ${rows.length} 件 / 当たらない ${loaded ? broken.length : "未確認"} 件 / 見た目の問題 ${loaded ? visual.length : "未確認"} 件`);
