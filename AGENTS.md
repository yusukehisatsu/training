# Codex 作業ガイド

日本語で対応する。パスはリポジトリのルートを基準にする。

## フィードバックの記録

新しい指導内容が共有されたら、保存の明示がなくても該当する手順を読んで実行する。

- ジムのトレーナーの回答・セッションメモ → [.agents/skills/trainer-feedback-record/SKILL.md](.agents/skills/trainer-feedback-record/SKILL.md)
- ゴルフコーチの指導・レッスンメモ → [.agents/skills/golf-feedback-record/SKILL.md](.agents/skills/golf-feedback-record/SKILL.md)

一般相談や既存記録の参照だけなら新規保存しない。原文は変更せず、同日分は追記する。記録後は差分で既存内容の保持を確認する。
公開ページへの反映は明示された場合だけ行う。保存済みの記録を反映するときも該当スキルの反映ルールを読み、原文ファイルへの重複追記を避ける。

## このリポジトリの目的

ソフトウェアプロジェクトではなく、ユーザー個人のトレーニング・ボディメイク情報を整理する**ドキュメントリポジトリ**。

- 体の課題（肩こり・反り腰・右ハム張り・左母趾痛・浅い呼吸など）と、それに対する改善方針を整理する
- 日々のトレーニング／ストレッチメニューを管理する
- パーソナルトレーナーからのフィードバックを蓄積し、メニューに反映する
- ゴルフレッスンで教わったことを**項目別の意識ポイント**として整理し、練習・ラウンドの前に読み返す自分用マニュアルを作る（フィードバック原文は `resource/golf/feedback/` に蓄積）
- 最終的に**GitHub Pages で公開**してパーソナルトレーナーにレビューしてもらうことを想定している
- ユーザーは解剖学を学習中のため、**筋肉名・関節・動きのメカニズムを科学的なレベル**で記述する方針

## 作業の選択

該当する `.agents/skills/<名前>/SKILL.md` を読む。記録・反映・評価の範囲を分ける。

- 保存や台帳更新は `resource/AGENTS.md` に従う。日付・週の開始は日本時間。
- 明示された指導の反映は `feedback-apply`。未反映・矛盾の調査は `feedback-review`。
- ジム・自宅メニューの評価は `training-menu-review`、レッスン分析は `golf-review`。評価のみなら変更しない。
- 身体に関する提案・編集前に `resource/profile.md` と対象の一次情報を読む。台帳は索引として使う。
- 公開ページの変更時は `.agents/content.md` を読む。原文掲載には本文への反映とは別に明示の依頼が必要。
- 変更後は `content-check` で検証する。退避した `archive/claude/` は編集しない。

`docs/` を GitHub Pages の公開単位とし、それ以外（`resource/`・`AGENTS.md`・`README.md`）は内部資料として公開対象外。

### ローカル確認

`docs/assets/js/app.js` は `fetch()` で Markdown を読むため `file://` では動かない。確認時は：

```sh
cd docs
python3 -m http.server 8080
# → http://localhost:8080/
```
