import { readFileSync } from "node:fs";

/**
 * Markdown内から抽出したTSVテーブルを表す型です。
 *
 * 例:
 *
 * ## functions
 *
 * ```tsv
 * node-id	node-kind	function-name	description
 * function-001	function	fetch-todos	Todo一覧を取得する
 * ```
 *
 * 上記のTSVは、以下のようなTsvTableになります。
 *
 * {
 *   name: "functions",
 *   columns: ["node-id", "node-kind", "function-name", "description"],
 *   rows: [
 *     {
 *       "node-id": "function-001",
 *       "node-kind": "function",
 *       "function-name": "fetch-todos",
 *       "description": "Todo一覧を取得する"
 *     }
 *   ]
 * }
 */
type TsvTable = {
  /** Markdown見出しから取得したテーブル名です。例: functions, variables, design-edges */
  name: string;

  /** TSVの1行目から取得したカラム名一覧です。 */
  columns: string[];

  /** TSVの2行目以降をオブジェクト化した行データです。 */
  rows: Record<string, string>[];
};

/**
 * 設計グラフ上のノードです。
 *
 * ノードは「設計書に登場するもの」を表します。
 *
 * 例:
 * - ページ
 * - 関数
 * - 変数
 * - 型
 * - API
 * - テーブル
 * - テストケース
 */
type SpecNode = {
  /** ノードを一意に識別するIDです。例: function-001 */
  id: string;

  /** ノードの種類です。例: page, function, variable, api, type, table */
  kind: string;

  /** 図に表示する短い名前です。例: fetch-todos */
  label: string;

  /** ノードの説明です。hoverや詳細ビューで使う想定です。 */
  description: string;

  /** このノードが定義されていたTSVテーブル名です。例: functions */
  tableName: string;
};

/**
 * 設計グラフ上のエッジです。
 *
 * エッジは「設計要素同士の関係」を表します。
 *
 * 例:
 * - page-001 uses function-001
 * - function-001 calls api-001
 * - function-001 writes variable-001
 * - type-001 maps-to table-001
 */
type SpecEdge = {
  /** エッジを一意に識別するIDです。例: edge-001 */
  id: string;

  /** 関係元ノードのIDです。例: page-001 */
  fromNodeId: string;

  /** 関係の種類です。例: uses, calls, reads, writes, returns, maps-to */
  edgeKind: string;

  /** 関係先ノードのIDです。例: function-001 */
  toNodeId: string;

  /** 関係の説明です。hoverや詳細ビューで使う想定です。 */
  description: string;
};

/**
 * 検証結果です。
 *
 * まずはerror / warningだけにしています。
 * VS Code拡張に接続するときは、この情報をDiagnosticCollectionへ変換します。
 */
type Diagnostic = {
  /** errorは壊れている状態、warningは推測や注意レベルの状態です。 */
  severity: "error" | "warning";

  /** 人間に表示する検証メッセージです。 */
  message: string;
};

/**
 * CLI引数から入力ファイルパスを取得します。
 *
 * 実行例:
 *
 * npm run graph -- ./todo.aispec.md
 *
 * process.argv は以下のような配列になります。
 *
 * [
 *   "node",
 *   ".../tsx",
 *   "./todo.aispec.md"
 * ]
 *
 * そのため、3番目の値を at(2) で取得しています。
 */
const inputPath = process.argv.at(2);

/**
 * 入力ファイルが指定されていない場合は、使い方を表示して終了します。
 */
if (!inputPath) {
  console.error("Usage: npm run graph -- ./todo.aispec.md");
  process.exit(1);
}

/**
 * MarkdownファイルをUTF-8文字列として読み込みます。
 *
 * この段階では、まだMarkdownとしての意味解析はしていません。
 * ただのテキストとして読み込み、後続処理でTSVコードブロックを抽出します。
 */
const markdown = readFileSync(inputPath, "utf8");

/**
 * MarkdownからTSVテーブルを抽出します。
 *
 * このMVPでは、TSVコードブロック直前のMarkdown見出しをテーブル名として扱います。
 *
 * 例:
 *
 * ## functions
 *
 * ```tsv
 * ...
 * ```
 *
 * この場合、テーブル名は "functions" になります。
 */
const tables = extractTsvTables(markdown);

/**
 * node-idを持つTSV行を、設計グラフのノードに変換します。
 *
 * 例:
 *
 * functionsテーブルの
 * function-001	function	fetch-todos
 *
 * は、function-001というノードになります。
 */
const nodes = buildNodes(tables);

/**
 * design-edgesテーブルを、設計グラフのエッジに変換します。
 *
 * 例:
 *
 * edge-001	page-001	uses	function-001
 *
 * は、page-001 --> function-001 という関係になります。
 */
const edges = buildEdges(tables);

/**
 * ノードとエッジの整合性を検証します。
 *
 * 現時点では、エッジが参照しているfrom/toノードが実在するかだけを検証します。
 */
const diagnostics = validateGraph(nodes, edges);

/**
 * 検証結果を標準エラーに出力します。
 *
 * Mermaid本体は標準出力へ出すため、検証メッセージは標準エラーへ出しています。
 * こうすると、以下のようにMermaidだけをファイルへ保存できます。
 *
 * npm run graph -- ./todo.aispec.md > graph.mmd
 */
for (const diagnostic of diagnostics) {
  const prefix = diagnostic.severity === "error" ? "ERROR" : "WARN";
  console.error(`${prefix}: ${diagnostic.message}`);
}

/**
 * 設計グラフをMermaid flowchart形式に変換して、標準出力に出します。
 */
const mermaid = renderMermaid(nodes, edges);
console.log(mermaid);

/**
 * MarkdownからTSVコードブロックを抽出します。
 *
 * この関数は、以下のルールで処理します。
 *
 * 1. Markdownを1行ずつ読む
 * 2. 見出し行を見つけたら、currentHeadingに保存する
 * 3. ```tsv を見つけたらTSVブロック開始
 * 4. 次の ``` までをTSV本文として集める
 * 5. TSVブロック終了時に、currentHeadingをテーブル名としてTSVを解析する
 *
 * 注意:
 * - このMVPでは、ネストしたコードブロックは扱いません
 * - tsv以外のコードブロックは無視します
 * - TSVコードブロックの直前にある最後の見出しをテーブル名として使います
 */
function extractTsvTables(markdownText: string): TsvTable[] {
  const lines = markdownText.split(/\r?\n/);
  const tables: TsvTable[] = [];

  let currentHeading = "";
  let isInTsvBlock = false;
  let tsvLines: string[] = [];

  for (const line of lines) {
    /**
     * Markdown見出しを検出します。
     *
     * 対象:
     * # title
     * ## functions
     * ### variables
     *
     * 見出しは、TSVブロックに入っていないときだけ更新します。
     */
    const headingMatch = line.match(/^#{1,6}\s+(.+)$/);
    const hasHeading = !!headingMatch;

    if (hasHeading && !isInTsvBlock) {
      currentHeading = headingMatch[1].trim();
      continue;
    }

    /**
     * TSVコードブロック開始を検出します。
     *
     * ```tsv
     * ```tsv id="xxx"
     *
     * のどちらも許容するため、startsWithで判定しています。
     */
    const isTsvBlockStart = line.trim().startsWith("```tsv");

    /**
     * コードブロック終了を検出します。
     *
     * このMVPでは、行全体が ``` の場合のみ終了とします。
     */
    const isCodeBlockEnd = line.trim() === "```";

    if (isTsvBlockStart && !isInTsvBlock) {
      isInTsvBlock = true;
      tsvLines = [];
      continue;
    }

    /**
     * TSVコードブロックの終了時に、集めた行をTsvTableへ変換します。
     */
    if (isCodeBlockEnd && isInTsvBlock) {
      isInTsvBlock = false;

      const table = parseTsvTable(currentHeading, tsvLines.join("\n"));
      const hasRows = !!table.rows.length;

      /**
       * データ行が1行以上ある場合だけ、テーブルとして追加します。
       * ヘッダーだけのテーブルは、このMVPでは無視します。
       */
      if (hasRows) {
        tables.push(table);
      }

      tsvLines = [];
      continue;
    }

    /**
     * TSVコードブロック内の行を収集します。
     */
    if (isInTsvBlock) {
      tsvLines.push(line);
    }
  }

  return tables;
}

/**
 * TSV文字列をTsvTableへ変換します。
 *
 * ルール:
 * - 1行目をヘッダーとして扱う
 * - 2行目以降をデータ行として扱う
 * - 区切り文字はタブのみ
 * - 行末の空白は削る
 * - 空行は無視する
 *
 * 注意:
 * - セル内タブは未対応です
 * - セル内改行は未対応です
 * - クォートによるエスケープは未対応です
 */
function parseTsvTable(name: string, text: string): TsvTable {
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => !!line);

  const headerLine = rows.at(0);
  const hasHeader = !!headerLine;

  if (!hasHeader) {
    return {
      name,
      columns: [],
      rows: [],
    };
  }

  const columns = headerLine.split("\t");

  const parsedRows = rows.slice(1).map((rowText) => {
    const values = rowText.split("\t");
    const row: Record<string, string> = {};

    /**
     * ヘッダーのカラム名をキーにして、各セルをオブジェクトへ変換します。
     *
     * 例:
     *
     * columns = ["node-id", "function-name"]
     * values = ["function-001", "fetch-todos"]
     *
     * row = {
     *   "node-id": "function-001",
     *   "function-name": "fetch-todos"
     * }
     */
    for (const [index, column] of columns.entries()) {
      row[column] = values[index] ?? "";
    }

    return row;
  });

  return {
    name,
    columns,
    rows: parsedRows,
  };
}

/**
 * TSVテーブル群からSpecNode一覧を作ります。
 *
 * このMVPでは、node-idカラムを持つテーブルを「ノード定義テーブル」とみなします。
 *
 * 例:
 * - pages
 * - functions
 * - variables
 * - types
 * - api-endpoints
 * - tables
 * - events
 * - test-cases
 *
 * design-edgesのようにnode-idを持たないテーブルは、ノードにはしません。
 */
function buildNodes(tables: TsvTable[]): SpecNode[] {
  const nodes: SpecNode[] = [];

  for (const table of tables) {
    const hasNodeId = table.columns.includes("node-id");

    if (!hasNodeId) {
      continue;
    }

    for (const row of table.rows) {
      const id = row["node-id"];
      const hasId = !!id;

      if (!hasId) {
        continue;
      }

      nodes.push({
        id,
        kind: row["node-kind"] || table.name,
        label: getNodeLabel(row, table.name),
        description: row.description || "",
        tableName: table.name,
      });
    }
  }

  return nodes;
}

/**
 * design-edgesテーブルからSpecEdge一覧を作ります。
 *
 * design-edgesは、設計要素同士の関係を表す特別なテーブルです。
 *
 * 必須カラム:
 * - edge-id
 * - from-node-id
 * - edge-kind
 * - to-node-id
 *
 * 任意カラム:
 * - description
 */
function buildEdges(tables: TsvTable[]): SpecEdge[] {
  const edgeTable = tables.find((table) => table.name === "design-edges");
  const hasEdgeTable = !!edgeTable;

  if (!hasEdgeTable) {
    return [];
  }

  return edgeTable.rows
    .map((row) => ({
      id: row["edge-id"],
      fromNodeId: row["from-node-id"],
      edgeKind: row["edge-kind"],
      toNodeId: row["to-node-id"],
      description: row.description || "",
    }))
    .filter((edge) => !!edge.id && !!edge.fromNodeId && !!edge.toNodeId);
}

/**
 * ノードの表示名を決めます。
 *
 * テーブルごとに名前カラムが違うため、よく使う名前カラムを順番に探します。
 *
 * 例:
 * - pagesなら page-name
 * - functionsなら function-name
 * - variablesなら variable-name
 * - typesなら type-name
 * - api-endpointsなら path
 *
 * どのカラムもなければ、node-idやテーブル名を使います。
 */
function getNodeLabel(row: Record<string, string>, fallback: string): string {
  const labelKeys = [
    "page-name",
    "function-name",
    "variable-name",
    "type-name",
    "path",
    "table-name",
    "event-name",
    "case-name",
  ];

  const matchedKey = labelKeys.find((key) => !!row[key]);

  if (matchedKey) {
    return row[matchedKey];
  }

  return row["node-id"] || fallback;
}

/**
 * グラフの参照整合性を検証します。
 *
 * 現在のMVPでは、以下を検証します。
 *
 * - edge.fromNodeId が既存ノードを参照しているか
 * - edge.toNodeId が既存ノードを参照しているか
 *
 * 将来的には以下も追加できます。
 *
 * - node-idの重複
 * - edge-idの重複
 * - edge-kindの許可値チェック
 * - functions.return-type-idがtypes.node-idを参照しているか
 * - api-endpoints.response-type-idがtypes.node-idを参照しているか
 * - table-columns.table-idがtables.node-idを参照しているか
 */
function validateGraph(nodes: SpecNode[], edges: SpecEdge[]): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const nodeIds = new Set(nodes.map((node) => node.id));

  for (const edge of edges) {
    const hasFromNode = nodeIds.has(edge.fromNodeId);
    const hasToNode = nodeIds.has(edge.toNodeId);

    if (!hasFromNode) {
      diagnostics.push({
        severity: "error",
        message: `edge "${edge.id}" references missing from-node-id "${edge.fromNodeId}"`,
      });
    }

    if (!hasToNode) {
      diagnostics.push({
        severity: "error",
        message: `edge "${edge.id}" references missing to-node-id "${edge.toNodeId}"`,
      });
    }
  }

  return diagnostics;
}

/**
 * SpecGraphをMermaid flowchartへ変換します。
 *
 * 出力例:
 *
 * flowchart LR
 *   page_001["todo-list-page\npage"]
 *   function_001["fetch-todos\nfunction"]
 *
 *   page_001 -->|uses| function_001
 *
 * 現在は最小構成のため、すべてのノードを同じ見た目で出力します。
 * 将来的にはnode.kindごとにclassを付けて色分けできます。
 */
function renderMermaid(nodes: SpecNode[], edges: SpecEdge[]): string {
  const lines: string[] = [];

  lines.push("flowchart LR");

  /**
   * まずノード定義を出力します。
   */
  for (const node of nodes) {
    const mermaidId = toMermaidId(node.id);
    const label = escapeMermaidLabel(`${node.label}\\n${node.kind}`);
    lines.push(`  ${mermaidId}["${label}"]`);
  }

  lines.push("");

  /**
   * 次にエッジ定義を出力します。
   */
  for (const edge of edges) {
    const fromId = toMermaidId(edge.fromNodeId);
    const toId = toMermaidId(edge.toNodeId);
    const edgeLabel = escapeMermaidLabel(edge.edgeKind);

    lines.push(`  ${fromId} -->|${edgeLabel}| ${toId}`);
  }

  return lines.join("\n");
}

/**
 * node-idをMermaidで安全に使えるIDへ変換します。
 *
 * MermaidのノードIDにはハイフンなどが混ざると扱いにくいため、
 * 英数字とアンダースコア以外をアンダースコアへ置換します。
 *
 * 例:
 * - page-001 -> page_001
 * - api-001 -> api_001
 */
function toMermaidId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_]/g, "_");
}

/**
 * Mermaidラベル内で壊れやすい文字を最低限エスケープします。
 *
 * このMVPではダブルクォートのみ対応します。
 * 必要に応じて、改行やHTML特殊文字の扱いも拡張できます。
 */
function escapeMermaidLabel(label: string): string {
  return label.replace(/"/g, '\\"');
}