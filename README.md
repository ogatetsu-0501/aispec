# aispec-graph

`todo.aispec.md` に書かれた TSV のノード・エッジ定義から Mermaid graph を生成する最小CLIです。

## 目的

人間が読みやすい Markdown 設計書を維持しながら、TSVで書かれた設計要素の関係を検証可能なグラフとして扱うための実験です。

## 使い方

```bash
npm install
npm run build
npm run graph -- ./todo.aispec.md
```

生成結果をファイルに保存する場合:

```bash
npm run graph -- ./todo.aispec.md > graph.mmd
```

## 含まれるもの

```text
package.json
tsconfig.json
README.md
todo.aispec.md
src/index.ts
```

## 現時点でできること

- Markdown内の `tsv` コードブロックを抽出する
- 直前の見出しをテーブル名として扱う
- `node-id` を持つTSVテーブルをノード一覧として扱う
- `design-edges` をエッジ一覧として扱う
- `from-node-id` / `to-node-id` の未定義参照を検出する
- Mermaid `flowchart LR` を生成する

## 現時点でやらないこと

- Mermaidコードブロックの解析
- Mermaidコードブロックの自動更新
- VS Code拡張との連携
- JSON Schema検証
- 外部TSV / Excel連携
