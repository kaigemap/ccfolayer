// ccfolayer セレクタ照合（GitHub Actions 用）
// ココフォリアのテスト部屋をヘッドレスの Chromium で開き、このリポジトリの CSS に書かれた
// セレクタが今のページで何個の要素に当たるかを数える。結果は selector-check-result.json と
// スクリーンショット（CSS を当てた状態）に保存する。
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";

// テスト部屋の URL は公開リポジトリに書かず、リポジトリの Secret「CCFOLIA_ROOM」から渡す
const ROOM = process.env.CCFOLIA_ROOM;
if (!ROOM) {
  console.log("::error::Secret CCFOLIA_ROOM（テスト部屋の URL）が設定されていません。");
  process.exit(1);
}
const FILES = {
  status: "status/ccfolayer-status-001.css",
  chat: "chat/ccfolayer-chat-001.css",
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
const isOptional = sel => OPTIONAL.includes(sel) || sel.includes("img[src*=")
  || (sel.includes("nth-last-child") && /\bimg\b/.test(sel));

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

// 見た目の確認用に、CSS を当てた状態のスクリーンショットを残す
for (const path of Object.values(FILES)) {
  await page.addStyleTag({ content: readFileSync(path, "utf8") }).catch(() => {});
}
await page.waitForTimeout(3_000);
await page.screenshot({ path: "selector-check.png" });
await browser.close();

const result = { checked_at: new Date().toISOString(), loaded, version, broken, rows };
writeFileSync("selector-check-result.json", JSON.stringify(result, null, 2));

const lines = [
  `## ccfolayer セレクタ照合`,
  ``,
  `- ココフォリア: ${version ?? "不明"}`,
  `- 部屋の読み込み: ${loaded ? "OK" : "失敗（キャラ駒が表示されなかった）"}`,
  `- 当たらなかったセレクタ: ${loaded ? broken.length : "未確認"}`,
  ...broken.map(b => `  - \`${b}\``),
];
if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n", { flag: "a" });
console.log(lines.join("\n"));
// PR やチェック結果の画面に出す注釈
if (!loaded) console.log("::error::テスト部屋の読み込みに失敗しました（キャラ駒が表示されませんでした）");
for (const b of broken) console.log(`::warning::当たらないセレクタ ${b}`);
console.log(`::notice::ココフォリア ${version ?? "不明"} / 照合 ${rows.length} 件 / 当たらない ${loaded ? broken.length : "未確認"} 件`);
