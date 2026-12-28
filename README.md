# Training Notes

個人のトレーニング記録と改善方針を整理する Web サイトのソース。
パーソナルトレーナーにレビューしてもらうことを想定し、GitHub Pages で公開している。

## 目的

身体の課題（肩こり・反り腰・右ハム張り・左母趾痛・浅い呼吸など）に対する改善方針と、日々のトレーニング／ストレッチ／生活習慣メニューを整理する。
解剖学的に「どの筋肉をどう改善するか」を、活性すべき筋／抑制すべき筋という分類で一貫して扱う。

## サイト構成

`docs/` を GitHub Pages として公開している（クライアントサイドで Markdown を描画）。

| セクション | ファイル | 内容 |
| --- | --- | --- |
| 課題 | `docs/content/issues.md` | 中心仮説・部位別の課題・改善優先順位・活性／抑制筋 |
| ジム | `docs/content/menu/gym.md` | 25 分／毎日の週間サイクル・日別メニュー |
| ゴルフ | `docs/content/golf.md` | レッスンで教わったことを項目別の意識ポイントに整理した自分用マニュアル |
| 自宅 | `docs/content/menu/home.md` | 風呂前 5 分ルーチン |
| ストレッチ | `docs/content/menu/stretch.md` | 入浴中ほぐし／入浴後リリース／寝る前ストレッチ |
| 生活 | `docs/content/menu/lifestyle.md` | 食事・呼吸法・姿勢・睡眠 |

## ディレクトリ概要

```
docs/        GitHub Pages 公開対象（HTML/CSS/JS + Markdown データ）
resource/    一次ソース（ChatGPT 整理・ジムマシン一覧・トレーナー／ゴルフレッスンのフィードバック原文・提案された種目集）
.agents/skills/  フィードバック保存などの作業手順（Codex スキル）
README.md    本ファイル
AGENTS.md    Codex 用の編集ルールと作業手順
archive/claude/  Claude Code 用の元ファイル
```

## Codex で記録する

トレーナーの返信やゴルフレッスンのメモをそのまま共有すると、原文と短い要約を日付別に保存する。同日分は同じファイルに追記する。スキルを指定する場合は、次のようにメモを続ける。

- `$trainer-feedback-record` 今日のトレーナーからの返信です…
- `$golf-feedback-record` 今日のゴルフレッスンで言われたことです…

公開ページも更新したい場合は「メニューにも反映して」「ゴルフのマニュアルにも反映して」と伝える。

Claude Code の設定を戻す場合は、ルートに同名のファイルやディレクトリがないことを確認し、`archive/claude/` 内の `CLAUDE.md` と隠しディレクトリ `.claude/` をルートにコピーする。

## ローカルプレビュー

`docs/assets/js/app.js` が `fetch()` で Markdown を読み込む構成のため、`file://` では動作しない。ローカルサーバー経由で開く：

```sh
cd docs
python3 -m http.server 8080
# → http://localhost:8080/
```

## 記録から反映まで

記録と週次チェックの基準は日本時間（月曜 0 時更新）。保存時に[トレーナー台帳](resource/trainer/feedback_index.md)または[ゴルフ台帳](resource/golf/feedback_index.md)も更新する。台帳は主な指導の反映先を探すための索引で、原文は各日付のリンクから確認できる。

| 依頼例 | スキル |
| --- | --- |
| 未反映の指導や矛盾を調べて | `$feedback-review` |
| 指定した回の指導をマニュアルに反映して | `$feedback-apply` |
| 25分の制約で今のメニューを評価して | `$training-menu-review` |
| 次のラウンドで意識することを3つに絞って | `$golf-review` |
| 公開ページと台帳の整合性を確認して | `$content-check` |

身体・設備の前提は [profile.md](resource/profile.md)、公開ページの編集規則は [content.md](.agents/content.md) にまとめている。GitHub Pages の配信元は docs/ のみ。Git リポジトリの閲覧者には内部資料も見える。ゴルフ原文の既存4件は維持し、今後「マニュアルに反映」だけでは原文を掲載しない。

## 検証

ルートで Python 3.12 と Node.js を使用する。ブラウザテストは一時サーバーを起動し、CDN から取得した marked の SHA-256 を照合する。GitHub Actions でも push と pull request 時に実行する。

```sh
node --check docs/assets/js/app.js
python3 tests/check.py
python3 -m venv /tmp/training-venv
source /tmp/training-venv/bin/activate
python3 -m pip install -r tests/requirements.txt
python3 -m playwright install chromium
python3 tests/browser.py
```

Playwright と Chromium が導入済みのクラウド環境では、仮想環境作成以降の代わりに `CHROMIUM_PATH=/usr/bin/chromium python3 tests/browser.py` を実行できる。
