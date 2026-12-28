---
name: content-check
description: 公開コンテンツ・記録台帳・UIの変更を検証する。編集後や整合性チェックの依頼時に使用。
---

# 公開コンテンツ・記録台帳・UIの変更を検証する

1. ルートで git status --short、git diff --check、python3 tests/check.py、node --check docs/assets/js/app.js を実行する。新規ファイルとステージ済み差分も確認する。
2. 記録時は原文と追記範囲、台帳の根拠を照合。公開変更時は .agents/content.md と差分を読み、個人情報や無許可の原文が混ざっていないか確認する。検査を通す目的で許可リストを増やさない。
3. docs/ またはブラウザテスト変更時は README.md の手順で python3 tests/browser.py も実行する。失敗した項目、原因、未実行の検証を区別して報告する。
