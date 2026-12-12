# 本家変更の意味移植ログ

本家`kawa-nobu/Open-Deck:Release`を直接mergeせず、変更意図を確認してカスタム版の現在構造へ再実装する。確認済みの位置は[`.github/upstream-base`](../.github/upstream-base)で管理する。

## 運用ルール

- 基準SHAから最新SHAまでの全コミットを「採用」「対応不要」「既に独自実装済み」のいずれかに分類する。
- 採用する場合も原則としてmerge／cherry-pickせず、関連テストを先に追加して意味単位で実装する。
- 全コミットを分類し、必須検証と実ブラウザー確認を終えたPRでのみ基準SHAを進める。
- 対応不要の変更も理由を残す。これにより次回レビューで同じ変更を読み直さない。

## 記録

| 確認日 | 範囲 | 判断 | 実装・検証 |
| --- | --- | --- | --- |
| 2026-07-18 | 初期基準 `aae4fdb6b5e619f47cbad3606dd6538f5692824a` | カスタム版の作成元として確認済み | 以後の更新を週次workflowで検知する |
| 2026-09-19 | R-14 の死コード整理 | 対応不要: 到達不能なtestmode/Brave分岐、未使用のothersns・iframe幅判定・空CSS、無効なrack `.value`代入、stale判定、コメントアウト旧コード、デバッグ出力。ロード失敗検出を実装しないため `watch_load_column` と無動作テストも削除 | `content.js` / `extensions/custom/column_dom.js` / `extensions/utils_helper.js`、Node回帰テストで不在を確認 |
| 2026-09-22 | BL-019 / BL-020 の重複整理 | 採用なし(構造整理): helper注入手順を `extensions/custom/helper_injector.js` へ集約し、`extensions/utils.js` / `extensions/auto_reload.js` / `extensions/media_viewer_block.js` / `extensions/text_review.js` の Init から呼ぶ。init CustomEvent は bubbles/composed 付きへ統一(helper 側は capture で受けるため受信結果は不変)。`text_review.js` の `EscapeHTML` / `CreateRandomID` は `safe_values` へ委譲(`'` のエスケープを safe_values 側へ追加)。`content.js` の `create_random_id` も同じ実体を参照し、グローバルな Shift 追跡(keydown/keyup)は `event.shiftKey` へ置換 | `content.js` / `extensions/utils.js` / `extensions/auto_reload.js` / `extensions/media_viewer_block.js` / `extensions/text_review.js`、`node tests/run.mjs` 140/140、`npm run test:e2e` 7/7、`verify.ps1` OK |
| 2026-09-22 | BL-040 / BL-041 の初期化・文章校正境界整理 | 採用なし(構造整理): `content.js` のカラム拡張初期化を対象型付きregistryへ集約し、`text_review.js` の指摘正規化・previewモデル・選択適用を `extensions/custom/text_review_model.js` へ分離。既存の対象型、load再初期化、media token登録、UTF-16 offset契約、UI通信を維持 | Node回帰テスト、Playwright E2E、配布検証で確認 |
| 2026-09-23 | BL-047 の配布手順一本化 | 採用なし(構造整理): 本家由来の `package.ps1` / `package.sh` と独自の `verify.ps1` / `verify.sh` が持っていたZIP名・同梱entry・manifest入れ替え・ZIP書き出しを `scripts/package.mjs` へ集約し、4スクリプトは node を呼ぶだけにした。ZIP名は公開側(旧 package.sh)の小文字 `Open-Deck_chromium_` / `Open-Deck_firefox_` に統一。本家で配布手順が変わった場合は `scripts/package.mjs` の `PACKAGE_ENTRIES` / `TARGETS` へ意味移植する | `scripts/package.mjs`、`tests/package.test.mjs`、旧 `package.ps1`(Compress-Archive)出力と entry 単位で欠落・余剰・内容差なし、`verify.ps1` / `verify.sh` OK |
| 2026-09-23 | BL-051 / BL-053 / BL-061 / BL-062 / BL-063 の本家ファイル修正 | 採用なし(構造整理・不具合修正): `content.js` のカラムHTML骨格と設定パネルを `extensions/custom/column_template.js` へ移し、`default_element` は `build()` 呼び出しだけにした(生成HTMLは移行前とバイト一致)。プロファイル削除時の `last_load_profile` 補正を `splice` と同じ同期区間へ移し、`save_current_profile` は存在しない番号へ書かない。`run()` ごとの `deck.css` の重複挿入を止めた。`background.js` は文章校正の送信値を文字列・25,000文字以内に限定し、API制限の監視へ twitter.com を追加。本家で同じ箇所が変わった場合は、テンプレートは `column_template.js` の `COLUMN_TYPES` へ意味移植する | `node tests/run.mjs`、`npx playwright test`、`scripts/package.mjs build/check` |
| 2026-09-26 | デッキ起動URLの判定 | 採用なし(不具合修正): `content.js` の `location.href` 完全一致(`https://x.com/run-opdeck` / `https://twitter.com/run-opdeck`)を `extensions/custom/deck_url.js` の `is_deck_url` へ置換。popup が開く twitter.com から x.com へのリダイレクトでクエリが付くとデッキが起動せず X の 404 のままになるため、https・x.com / twitter.com とそのサブドメイン・パス `/run-opdeck`(末尾スラッシュ可)で判定し、クエリとハッシュは無視する。本家で起動判定が変わった場合は `deck_url.js` へ意味移植する | `tests/deck_url.test.mjs`、`tests/e2e/deck-url.spec.mjs`(修正前は失敗、修正後は成功)、`node tests/run.mjs`、`npx playwright test` |
| 2026-10-04 | BL-079 文章校正の古い結果による上書き | 採用なし(不具合修正): `extensions/text_review.js` の `Review` に校正元エディタを渡し、属性 `opd_text_review_source` で印を付ける。結果表示時と適用直前に印・接続・本文(`innerText.trim()`)を検査し、変わっていれば再校正を案内する `textReview_stale` を表示する。適用イベントへ `source_text` / `source_id` を追加し、`extensions/text_review_helper.js` は `isReviewSourceCurrent` で選択前と選択待ち後に同じ検査をしてから置換する。関数の移動・削除なし。本家で適用経路が変わった場合はこの検査を意味移植する | `tests/text_review.test.mjs`、`node tests/run.mjs` |
| 2026-10-04 | BL-081 のプロファイル追加・削除の保存 | 採用なし(不具合修正): `content.js` のプロファイル保存・削除ボタンが `opd_profile_store` / `opd_settings` / タブ保存を別々に書き、失敗後も後続の保存と一覧表示を進めていたため、`extensions/custom/column_state.js` の `commit_profile_add` / `commit_profile_delete` で3キーを1回の書き込みにまとめた。失敗時は `content.js` 側でメモリの一覧・現在番号・表示を元へ戻す。`content.js` の `copy_profile_tab_state` / `delete_profile_tab_state` は削除。本家でプロファイルの追加・削除が変わった場合は `column_state.js` の commit 関数へ意味移植する | `tests/column_state_migration.test.mjs`(書き込み失敗の注入)、`tests/content_regression.test.mjs`、`node tests/run.mjs` 204/204 |

## 2026-12-12 の Release 評価

[Issue #3](https://github.com/ytaka-fort57/Open-Deck-Custom/issues/3) の記載は `cdb42ba` まで。
今回の比較は [`aae4fdb..08870ee`](https://github.com/kawa-nobu/Open-Deck/compare/aae4fdb6b5e619f47cbad3606dd6538f5692824a...08870eea37d55fee79a2345b63ee243c89ec6890) の63コミット・17ファイル。Custom の作業基点は `45b54746857c0d11efa89669bbaf21a66bbf0b56`。

| 本家コミット | 判断 | Custom 側の根拠 |
| --- | --- | --- |
| `6556e00` `413e719` `5ac66bb` `fdfabba` `2b852af` | 対応不要 | 今回は起動と favicon の既存処理を維持する。Custom は `deck_url.js` でクエリ付き起動 URL に対応し、`page_observer_lifecycle.js` でタイトルと favicon を管理する。本家の document_start でページを置換する方式は注入時期とホストページの読み込みを変えるため、起動最適化として別に評価する。 |
| `a961d9d` `86916cb` | 採用 | デッキの表示位置を固定し、ラックをスクロールバーを除いた表示領域に収める。二段目の生成・削除やカラムの保存手順は既存の経路を使う。 |
| `69c19e1` `8d3bda8` `7d6f1a2` `e2ef7b3` `81c02f7` | 採用・既存対応 | 旧クライアントの引用カード探索と動画コントロールの除外を維持する。新クライアントの Fiber でクリックしたメディアを特定し、最寄りの投稿・引用のメディアと Relay の動画情報を既存ビューアーへ渡す。選択した動画に再生 URL がなければ X に操作を委ねる。 |
| `438a321` `d320fbe` | 採用・既存対応 | Custom は `45b5474` で旧 `onRefresh` と新 `li[data-index]` の Fiber 探索に対応済み。空リストでも `main section[aria-labelledby]` から props の API と hook の API を探し、更新時ごとに取り直す。iframe のフォーカス・スクロール保護も継続する。 |
| `7c7dde7` `62ac47d` `5e1a908` `f7031fb` | 対応不要 | Custom の配布バージョンと表示は独立している。 |
| `3b8f86f` `6377f2c` `790b24b` | 対応不要 | ボタン・背景の見た目と変数名の変更。Custom のビューアー UI とメディア URL 検査を維持する。 |
| `cdb5b0b` | 既存対応 | `keyboard_shortcuts.js` の左右キーと Escape を既存 E2E で検証する。 |
| `a8ca0bb` `9581ad2` `168c435` | 見送り | 読み込みインジケーター、ホイール送り、矢印位置固定は独立したビューアー UI の改善。現行の画像・動画切り替え、キー操作、動画コントロールで閲覧できるため、この互換修正には含めない。 |
| `0d9cf5e` `c9d54c9` `9bfeff8` `7d05dcf` | 一部採用・残件あり | 新クライアントの仮想リストで既存のテキスト・メディア表示設定を適用する。非表示の中身を外し、測定用に 1 px を保持する。引用の有無で分ける追加モードは保存・インポート契約への追加を要するため保留。既存の値 `0`〜`2` を維持する。 |
| `5bb4630` `3803f18` `560bf6c` `3ec78ef` | 見送り | 本家はカラム単位で全リポストを隠す新設定。Custom のリスト用フィルターとローカル X Pro の自己リポスト・広告判定は対象が異なる。設定追加として独立に扱う。 |
| `fbe8fc5` `618e122` `e8676b8` `9c262d2` `a83fc63` | 見送り | システム設定画面と任意 CSS の新機能。Custom の配布対象・設定ストレージと独立しており、既存カラム互換には必要ない。 |
| `124882f` `7d6dd10` | 採用・既存対応 | `column_resource_registry.js` を通じてリスナー・タイマー・メディア token を管理し、`column_frame_css.js` をロード時と操作時の両方で利用済み。選んだ表示モードを再初期化時に読む属性にも反映する。 |
| `42f3305` `d044c27` `27e7a4c` `ff7c86a` | 対応不要 | 本家の開発用フラグを追加・取り消し。最終先端に機能差なし。 |
| `719a344` `9f0bbb5` `ad2ae0b` `c16f639` `3ab98e0` | 採用 | 各 iframe の実 DOM セレクターで下部ナビゲーションと上部・リストヘッダーを扱い、タブと戻るボタンを維持する。新しい戻るボタンを Custom のカラム履歴へ接続する。 |
| `7b824ef` `d8282d6` `0e080cb` | 対応不要 | 選んだ処理では機能ごとに iframe の DOM と React API を検出する。親デッキのクライアント種別を全 iframe へ流用する判定は採らない。 |
| `66d35fd` | 既存対応・補完 | `column_history.js` とナビゲーションポリシーでカラム単位の戻るを扱う。新クライアントの矢印を既存経路に追加する。History API 自体を差し替える本家方式のブラウザー前後ボタン・直接 API 呼び出しは未検証。 |
| `76079fd` | 保留 | プロフィール本文とタブを巻き込まずに上部だけを隠す挙動は実 X で DOM を確認する必要がある。 |
| `dc270ef` `793b60d` `5d9f4a7` | 保留 | 新クライアントの投稿ダイアログ、textarea への校正適用、ハッシュタグ復元、閉じる・下部バーの変更は一連の投稿経路として評価する。既存の stale-source 保護を textarea でも維持する必要がある。 |
| `6e32117` `43a84bb` | 見送り | コピー時のトラッキング削除と関連翻訳。システム設定に依存する独立機能で、Clipboard / execCommand の置き換えも今回の更新経路に不要。 |
| `2581f74` `cdb42ba` `710706d` `08870ee` | 統合点 | 親コミットの変更を各行へ記録した。マージ結果から独立して採用する変更はない。 |

ローカルの X Pro おすすめ列はデッキ用のメディア・更新ヘルパーを注入せず、専用の iframe CSS と X 標準メディア表示を使う。現行 Custom のマニフェストとローカル試作の注入先は維持した。元の作業ツリーから差分を読み取り、一時ワークツリーに組み合わせた。ローカルと `origin/custom` で同等だった旧更新テストの重複を除いて適用し、おすすめ列の画像拡大・切り替え・閉じる操作を含む X Pro のヘッドレス E2E が12件通過した。

Custom 単体で `verify.ps1` の Node 回帰226件、Chromium／Firefox ZIP 検査、隔離 Chromium の E2E 24件、行末・EditorConfig 検査が通過した。E2E では、空の新タイムライン更新、引用画像の描画と切り替え、表示モード、戻る操作のカラム分離、ラックの下端を確認した。断片的な Relay 動画データと再生 URL がないときの動作は Node fixture で確認した。

追跡基点は `aae4fdb6b5e619f47cbad3606dd6538f5692824a` のまま。上表で保留した挙動と、ログイン済み実 X での検証が残る。Issue #3 はこの PR の後も追跡に使う。

## 追記テンプレート

```markdown
| YYYY-MM-DD | `base..latest` | 採用: ... / 対応不要: ... / 既存対応: ... | PRまたはcommit、`verify`結果、ブラウザー確認結果 |
```
