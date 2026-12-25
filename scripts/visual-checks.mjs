// ccfolayer 見た目チェック
// CSS を1ファイルずつ当てた画面で、要素の寸法と位置が CSS の設定どおりになっているかを確かめる。
// どの関数もブラウザのページ内で実行され、問題の説明（日本語）の配列を返す。
// 期待値はハードコードせず、CSS の :root の変数（--avatar-width など）から読むので、
// 利用者が色やサイズを書き換えても誤検知しない。

// ステータス表示（status/ccfolayer-status-001.css）
export function checkStatus() {
  const T = 1.5; // 許容誤差（px）
  const problems = [];
  const root = getComputedStyle(document.documentElement);
  const px = name => {
    const v = root.getPropertyValue(name).trim();
    if (v.endsWith("rem")) return parseFloat(v) * parseFloat(getComputedStyle(document.documentElement).fontSize);
    return parseFloat(v);
  };
  const near = (a, b) => Math.abs(a - b) <= T;
  const rect = e => e.getBoundingClientRect();
  const W = px("--avatar-width"), H = px("--avatar-height"), B = px("--avatar-border-size") || 0;
  const RADIUS = px("--avatar-border-radius");
  const SW = px("--status-width"), SH = px("--status-height"), SB = px("--status-border-width") || 0;
  const COLS = px("--status-column") || 1;

  const rows = [...document.querySelectorAll("div:has(> .MuiBadge-root > .MuiAvatar-root)")];
  if (rows.length === 0) return ["キャラ駒のステータス表示が見つからない"];

  let prevBottom = -Infinity;
  rows.forEach((row, i) => {
    const name = `${i + 1}人目`;
    const frameEl = row.querySelector(":scope > .MuiBadge-root > .MuiAvatar-root");
    if (!frameEl) { problems.push(`${name}: アバター枠が見つからない`); return; }
    const f = rect(frameEl);

    // キャラ同士が縦に並ぶ
    if (f.top < prevBottom - T) problems.push(`${name}: 前のキャラと重なっている`);
    prevBottom = rect(row).bottom;

    // アバター枠の大きさと角丸
    if (!near(f.width, W) || !near(f.height, H))
      problems.push(`${name}: アバター枠が ${Math.round(f.width)}×${Math.round(f.height)}（設定は ${W}×${H}）`);
    const r = parseFloat(getComputedStyle(frameEl).borderTopLeftRadius);
    if (!near(r, RADIUS)) problems.push(`${name}: アバター枠の角丸が ${r}px（設定は ${RADIUS}px）`);

    // 画像が枠の内側いっぱいに広がる
    const img = frameEl.querySelector("img");
    if (img) {
      const m = rect(img);
      if (!near(m.left, f.left + B) || !near(m.top, f.top + B) || !near(m.width, W - 2 * B) || !near(m.height, H - 2 * B))
        problems.push(`${name}: アバター画像が枠に収まっていない（${Math.round(m.width)}×${Math.round(m.height)}、枠からのずれ ${Math.round(m.left - f.left)},${Math.round(m.top - f.top)}）`);
    }

    // イニシアチブ表示は枠の右上の内側にぴったり付く。空のものは表示しない
    const badge = row.querySelector(".MuiBadge-badge:not(.MuiBadge-invisible)");
    if (badge) {
      const b = rect(badge);
      if (!near(b.right, f.right - B) || !near(b.top, f.top + B))
        problems.push(`${name}: イニシアチブ表示が枠の右上からずれている（右 ${Math.round(f.right - B - b.right)}px、上 ${Math.round(b.top - f.top - B)}px）`);
    }
    for (const e of row.querySelectorAll(".MuiBadge-badge.MuiBadge-invisible")) {
      const b = rect(e);
      if (getComputedStyle(e).display !== "none" && b.width > 0 && b.height > 0)
        problems.push(`${name}: 空のイニシアチブ表示が見えている`);
    }

    // ステータスはアバターの下に並ぶ
    const area = row.querySelector(":scope > div");
    if (!area) { problems.push(`${name}: ステータス欄が見つからない`); return; }
    if (rect(area).top < f.bottom - T) problems.push(`${name}: ステータス欄がアバターに重なっている`);

    const bars = [...row.querySelectorAll(":scope > div > div > div")];
    let prev = null;
    bars.forEach((bar, j) => {
      const label = `${name}のステータス${j + 1}`;
      const s = rect(bar);
      if (!near(s.width, SW + 2 * SB) || !near(s.height, SH + 2 * SB))
        problems.push(`${label}: バーが ${Math.round(s.width)}×${Math.round(s.height)}（設定は ${SW + 2 * SB}×${SH + 2 * SB}）`);
      const fill = bar.querySelector(":scope > div:nth-child(2) > div");
      if (fill) {
        const g = rect(fill);
        if (!near(g.height, SH)) problems.push(`${label}: ゲージの高さが ${Math.round(g.height)}px（設定は ${SH}px）`);
        if (g.width > SW + T) problems.push(`${label}: ゲージがバーからはみ出している`);
      }
      const text = bar.querySelector("p");
      if (text) {
        const t = rect(text);
        if (t.top >= s.top) problems.push(`${label}: 名前と値がバーの上に出ていない`);
        if (t.left < s.left - T || t.left > s.left + 10) problems.push(`${label}: 名前と値がバーの左端からずれている`);
      }
      // 1列のときは縦に、同じ左端で並ぶ
      if (prev && COLS === 1) {
        if (s.top < prev.bottom - T) problems.push(`${label}: 前のバーと重なっている`);
        if (!near(s.left, prev.left)) problems.push(`${label}: 前のバーと左端がそろっていない`);
      }
      prev = s;
    });
  });
  return problems;
}

// チャット表示（chat/ccfolayer-chat-001.css）
export function checkChat() {
  const T = 1.5;
  const problems = [];
  const rootEl = document.documentElement;
  const root = getComputedStyle(rootEl);
  const remPx = parseFloat(getComputedStyle(rootEl).fontSize);
  const px = name => {
    const v = root.getPropertyValue(name).trim();
    return v.endsWith("rem") ? parseFloat(v) * remPx : parseFloat(v);
  };
  const near = (a, b) => Math.abs(a - b) <= T;
  const rect = e => e.getBoundingClientRect();
  const ICON_W = px("--icon-width"), ICON_H = px("--icon-height");
  const MAIN_W = px("--primary-icon-width"), MAIN_H = px("--primary-icon-height");
  const MAIN_CHAT_H = px("--primary-chat-height");
  const FONT = px("--font-size-result"), MAIN_FONT = px("--primary-chat-font-size");

  const items = [...document.querySelectorAll(".MuiList-root > div > div")];
  if (items.length === 0) return ["チャットの発言が見つからない"];

  // 表示されるのは最後の5件だけ
  const shown = items.filter(d => getComputedStyle(d).display !== "none");
  const expected = Math.min(5, items.length);
  if (shown.length !== expected) problems.push(`表示されている発言が ${shown.length} 件（設定は最後の ${expected} 件）`);
  if (shown.some(d => items.indexOf(d) < items.length - expected)) problems.push("最後の5件より前の発言が表示されている");

  const list = document.querySelector(".MuiList-root");
  const listLeft = list ? rect(list).left : 0;
  let prev = null;
  shown.forEach((d, i) => {
    const isMain = d === items[items.length - 1];
    const name = isMain ? "最後の発言" : `最後から${shown.length - i}番目の発言`;
    const box = rect(d);
    if (prev && box.top < prev.bottom - 2) problems.push(`${name}: 前の発言と重なっている`);
    prev = box;

    const av = d.querySelector(".MuiListItemAvatar-root");
    const wrap = av && av.firstElementChild;
    const text = d.querySelector("p.MuiTypography-root");
    if (isMain) {
      if (!near(box.height, MAIN_CHAT_H)) problems.push(`${name}: 高さが ${Math.round(box.height)}px（設定は ${MAIN_CHAT_H}px）`);
      if (wrap) {
        const w = rect(wrap);
        if (!near(w.width, MAIN_W) || !near(w.height, MAIN_H)) problems.push(`${name}: 大きいアイコンの枠が ${Math.round(w.width)}×${Math.round(w.height)}（設定は ${MAIN_W}×${MAIN_H}）`);
        if (!near(w.bottom, box.bottom)) problems.push(`${name}: 大きいアイコンの下端が発言欄の下端からずれている`);
        if (!near(w.left, listLeft)) problems.push(`${name}: 大きいアイコンが左端からずれている`);
      }
      const img = av && av.querySelector("img");
      if (img) {
        const m = rect(img);
        if (!near(m.width, MAIN_W) || m.height > MAIN_H + T) problems.push(`${name}: 大きいアイコン画像が ${Math.round(m.width)}×${Math.round(m.height)}（幅 ${MAIN_W}px、高さ ${MAIN_H}px 以内のはず）`);
      }
      if (text && !near(parseFloat(getComputedStyle(text).fontSize), MAIN_FONT)) problems.push(`${name}: 文字の大きさが ${getComputedStyle(text).fontSize}（設定は ${MAIN_FONT}px）`);
    } else {
      if (wrap) {
        const w = rect(wrap);
        if (!near(w.width, ICON_W) || !near(w.height, ICON_H)) problems.push(`${name}: アイコンの枠が ${Math.round(w.width)}×${Math.round(w.height)}（設定は ${ICON_W}×${ICON_H}）`);
        if (!near(w.left, listLeft + MAIN_W)) problems.push(`${name}: アイコンが大きいアイコンの右に並んでいない（左から ${Math.round(w.left - listLeft)}px、設定は ${MAIN_W}px）`);
      }
      const img = av && av.querySelector("img");
      if (img) {
        const m = rect(img);
        if (!near(m.width, ICON_W) || !near(m.height, ICON_H)) problems.push(`${name}: アイコン画像が ${Math.round(m.width)}×${Math.round(m.height)}（設定は ${ICON_W}×${ICON_H}）`);
      }
      if (text && !near(parseFloat(getComputedStyle(text).fontSize), FONT)) problems.push(`${name}: 文字の大きさが ${getComputedStyle(text).fontSize}（設定は ${FONT}px）`);
    }
    if (text && av && rect(text).left < rect(av).right - T) problems.push(`${name}: 本文がアイコンに重なっている`);
  });
  return problems;
}

// 雑談タブ表示（chat/ccfolayer-chat-zatsudan-001.css）
// 最後の3件だけを小さいアイコン付きで縦に並べ、下揃え（または上揃え）にする
export function checkZatsudan() {
  const T = 1.5;
  const problems = [];
  const rootEl = document.documentElement;
  const root = getComputedStyle(rootEl);
  const remPx = parseFloat(root.fontSize);
  const raw = name => root.getPropertyValue(name).trim();
  const px = name => {
    const v = raw(name);
    return v.endsWith("rem") ? parseFloat(v) * remPx : parseFloat(v);
  };
  const near = (a, b) => Math.abs(a - b) <= T;
  const rect = e => e.getBoundingClientRect();
  const ICON_W = px("--icon-width"), ICON_H = px("--icon-height");
  const FONT = px("--font-size-result");
  const SPACE = px("--result-space") || 0;
  const SHOWN = 3;

  const list = document.querySelector(".MuiList-root");
  const items = [...document.querySelectorAll(".MuiList-root > div > div")];
  if (!list || items.length === 0) return ["チャットの発言が見つからない"];

  const shown = items.filter(d => getComputedStyle(d).display !== "none");
  const expected = Math.min(SHOWN, items.length);
  if (shown.length !== expected) problems.push(`表示されている発言が ${shown.length} 件（設定は最後の ${expected} 件）`);
  if (shown.some(d => items.indexOf(d) < items.length - expected)) problems.push(`最後の${SHOWN}件より前の発言が表示されている`);
  if (shown.length === 0) return problems;

  // 上揃え・下揃えの位置（--is-bottom が auto なら上揃え）
  const l = rect(list);
  const first = rect(shown[0]), last = rect(shown[shown.length - 1]);
  if (raw("--is-bottom") === "auto") {
    const want = l.top + (px("--is-top") || 0) + SPACE;
    if (!near(first.top, want)) problems.push(`最初の発言の上端が ${Math.round(first.top - l.top)}px（設定は ${Math.round(want - l.top)}px）`);
  } else {
    const want = l.bottom - (px("--is-bottom") || 0) - SPACE;
    if (!near(last.bottom, want)) problems.push(`最後の発言の下端がチャット欄の下から ${Math.round(l.bottom - last.bottom)}px（設定は ${Math.round(l.bottom - want)}px）`);
  }
  if (last.bottom > innerHeight + T) problems.push("最後の発言が画面の下にはみ出している");

  let prev = null;
  shown.forEach((d, i) => {
    const name = `最後から${shown.length - i}番目の発言`;
    const box = rect(d);
    if (prev) {
      if (box.top < prev.bottom - T) problems.push(`${name}: 前の発言と重なっている`);
      // 発言同士の間隔は --result-space ぶんだけ（仮想リストの位置ずらしが残ると大きく空く）
      if (box.top - prev.bottom > SPACE + T) problems.push(`${name}: 前の発言との間が ${Math.round(box.top - prev.bottom)}px 空いている（設定は ${SPACE}px）`);
    }
    prev = box;

    const av = d.querySelector(".MuiListItemAvatar-root");
    const wrap = av && av.firstElementChild;
    if (wrap) {
      const w = rect(wrap);
      if (!near(w.width, ICON_W) || !near(w.height, ICON_H)) problems.push(`${name}: アイコンの枠が ${Math.round(w.width)}×${Math.round(w.height)}（設定は ${ICON_W}×${ICON_H}）`);
    }
    const img = av && av.querySelector("img");
    if (img) {
      const m = rect(img);
      if (!near(m.width, ICON_W)) problems.push(`${name}: アイコン画像の幅が ${Math.round(m.width)}px（設定は ${ICON_W}px）`);
    }
    const text = d.querySelector("p.MuiTypography-root");
    if (text && !near(parseFloat(getComputedStyle(text).fontSize), FONT)) problems.push(`${name}: 文字の大きさが ${getComputedStyle(text).fontSize}（設定は ${FONT}px）`);
    if (text && av && rect(text).left < rect(av).right - T) problems.push(`${name}: 本文がアイコンに重なっている`);
  });
  return problems;
}
