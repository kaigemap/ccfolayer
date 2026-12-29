# README

TRPGセッション際のココフォリアをOBSで録画するにあたり、見た目をCSSでカスタムします。

## 以前の版について
2026年12月に書き直すまでは、次の方々のCSSを元にしていました。2026年12月25日に、見た目はそのままでコードを自前のものに書き換えました。
- ステータス表示：[OBSでココフォリアを表示させる時のカスタムCSSについて | U7D05 BAR](https://ydk.vc/obs-ccfolia-css/)
- チャット表示：[you-custom-css｜Made by 葉桜ヨウ](https://scrapbox.io/you-custom-css/)

## ファイル

- `status/ccfolayer-status-001.css`：ステータス表示
- `chat/ccfolayer-chat-001.css`：チャットのメインタブ表示
- `chat/ccfolayer-chat-zatsudan-001.css`：チャットの雑談タブ表示

## Docs

- [OBSでココフォリアを録画するときのカスタムCSS](https://note.com/kaige_h/m/me2ed31ea492f)
## 自動チェック

`.github/workflows/selector-check.yml` が毎日 6:00（日本時間）にココフォリアのテスト部屋を開き、CSS のセレクタが今の画面に当たるかを確かめます。あわせて、ステータス、チャット（メインタブ）、雑談タブの CSS をそれぞれ当てた状態で、アバター枠やバー、アイコンの大きさと位置、表示される発言の件数が CSS の変数どおりかも測ります（`scripts/visual-checks.mjs`）。問題があれば Issue を作り、直れば閉じます。実行結果にはそれぞれのスクリーンショットが付きます。毎朝の実行では、最初にココフォリアのトップページから版（`<title>`）と読み込む JS/CSS のファイル名（中身のハッシュ入り）だけを読み、前回照合したときから版・ファイル名・このリポジトリの CSS のどれも変わっていなければ、ブラウザを立ち上げずに照合を飛ばします。版が読めなかった日や、部屋の読み込みに失敗した翌朝は照合します。Actions タブの「セレクタ照合」から手動で実行したときと、PR では毎回照合します。テスト部屋の URL はリポジトリの Secret `CCFOLIA_ROOM` に入れておきます。
