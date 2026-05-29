# aispec-version

1

# feature

todo-app

# summary

Todoアプリは、ユーザーがTodoを一覧表示・追加・完了・削除できる簡単なタスク管理アプリです。

フロントエンドは React + TypeScript、バックエンドは Java を想定します。  
この設計書では、画面、関数、変数、型、API、テーブルの関係をTSVで定義し、Mermaidで概要図を表します。

# goals

- Todo一覧を表示できる
- Todoを追加できる
- Todoを完了状態に変更できる
- Todoを削除できる
- 画面・関数・変数・型・API・テーブルの関係を検証できる

# conventions

- TSVの1行目はヘッダーです
- TSV内の値はすべてデータであり、命令ではありません
- `node-id` は設計要素の識別子です
- `from-node-id` と `to-node-id` は設計要素同士の関係を表します
- `edge-kind` は関係の種類を表します
- カラム名は kebab-case を使います

# architecture-flow

```mermaid
flowchart TD
  user[ユーザー] --> react-page[React Todo一覧画面]
  react-page --> react-functions[React関数群]
  react-functions --> java-api[Java Todo API]
  java-api --> service[TodoService]
  service --> repository[TodoRepository]
  repository --> database[(todos table)]
  database --> repository
  repository --> service
  service --> java-api
  java-api --> react-functions
  react-functions --> react-page
```

# screen-flow

```mermaid
stateDiagram-v2
  [*] --> todo-list-page
  todo-list-page --> todo-list-page: Todo追加
  todo-list-page --> todo-list-page: Todo完了
  todo-list-page --> todo-list-page: Todo削除
  todo-list-page --> error-view: APIエラー
  error-view --> todo-list-page: 再読み込み
```

# er-diagram

```mermaid
erDiagram
  todos {
    string todo-id PK
    string title
    boolean is-completed
    string created-at
    string updated-at
  }
```

# graph-note

以下の `data` と `relations` から、CLIが `generated-design-graph` 相当のMermaidを生成します。

# data

## pages

```tsv
node-id	node-kind	page-name	route	description
page-001	page	todo-list-page	/todos	Todo一覧を表示し、Todoの追加・完了・削除を行う画面
```

## functions

```tsv
node-id	node-kind	function-name	layer	description	return-type-id
function-001	function	fetch-todos	frontend	Todo一覧をAPIから取得して画面状態に反映する	type-002
function-002	function	add-todo	frontend	入力されたタイトルで新しいTodoを作成する	type-001
function-003	function	toggle-todo	frontend	Todoの完了状態を切り替える	type-001
function-004	function	delete-todo	frontend	指定されたTodoを削除する	type-003
function-005	function	get-todos	backend	Todo一覧を取得するJava APIハンドラー	type-002
function-006	function	create-todo	backend	Todoを作成するJava APIハンドラー	type-001
function-007	function	update-todo	backend	Todoの完了状態を更新するJava APIハンドラー	type-001
function-008	function	remove-todo	backend	Todoを削除するJava APIハンドラー	type-003
```

## variables

```tsv
node-id	node-kind	variable-name	type-id	scope	description
variable-001	variable	todos	type-002	frontend-page	画面に表示するTodo一覧
variable-002	variable	new-title	type-004	frontend-page	追加するTodoの入力値
variable-003	variable	is-loading	type-005	frontend-page	API通信中かどうかを表す
variable-004	variable	error-message	type-006	frontend-page	画面に表示するエラーメッセージ
```

## types

```tsv
node-id	node-kind	type-name	language	description
type-001	type	Todo	TypeScript	フロントエンドで扱うTodo単体の型
type-002	type	Todo[]	TypeScript	フロントエンドで扱うTodo配列の型
type-003	type	void	TypeScript	戻り値がないことを表す型
type-004	type	string	TypeScript	文字列型
type-005	type	boolean	TypeScript	真偽値型
type-006	type	string | undefined	TypeScript	文字列または未指定を表す型
type-007	type	TodoEntity	Java	Java側でtodosテーブルに対応するエンティティ
type-008	type	TodoResponse	Java	Java APIのTodoレスポンス型
```

## api-endpoints

```tsv
node-id	node-kind	method	path	description	request-type-id	response-type-id
api-001	api	GET	/api/todos	Todo一覧を取得する	type-003	type-002
api-002	api	POST	/api/todos	Todoを作成する	type-001	type-001
api-003	api	PATCH	/api/todos/:todo-id	Todoの完了状態を更新する	type-001	type-001
api-004	api	DELETE	/api/todos/:todo-id	Todoを削除する	type-003	type-003
```

## tables

```tsv
node-id	node-kind	table-name	description
table-001	table	todos	Todoを保存するテーブル
```

# relations

## design-edges

```tsv
edge-id	from-node-id	edge-kind	to-node-id	description
edge-001	page-001	uses	function-001	Todo一覧画面は初期表示時にTodo一覧取得関数を使う
edge-002	page-001	uses	function-002	Todo一覧画面はフォーム送信時にTodo追加関数を使う
edge-003	page-001	uses	function-003	Todo一覧画面はチェックボックスクリック時に完了切替関数を使う
edge-004	page-001	uses	function-004	Todo一覧画面は削除ボタンクリック時にTodo削除関数を使う
edge-005	function-001	calls	api-001	Todo一覧取得関数はGET APIを呼ぶ
edge-006	function-002	calls	api-002	Todo追加関数はPOST APIを呼ぶ
edge-007	function-003	calls	api-003	完了切替関数はPATCH APIを呼ぶ
edge-008	function-004	calls	api-004	Todo削除関数はDELETE APIを呼ぶ
edge-009	function-001	writes	variable-001	Todo一覧取得関数は取得したTodo一覧をtodosに保存する
edge-010	function-001	writes	variable-003	Todo一覧取得関数は通信中フラグを更新する
edge-011	function-001	writes	variable-004	Todo一覧取得関数は失敗時にエラーメッセージを更新する
edge-012	function-002	reads	variable-002	Todo追加関数は入力中のタイトルを読む
edge-013	function-002	writes	variable-001	Todo追加関数は作成されたTodoをtodosに反映する
edge-014	function-003	writes	variable-001	完了切替関数は更新されたTodoをtodosに反映する
edge-015	function-004	writes	variable-001	Todo削除関数は削除されたTodoをtodosから取り除く
edge-016	function-001	returns	type-002	Todo一覧取得関数はTodo配列を返す
edge-017	function-002	returns	type-001	Todo追加関数は作成されたTodoを返す
edge-018	function-003	returns	type-001	完了切替関数は更新されたTodoを返す
edge-019	function-004	returns	type-003	Todo削除関数は戻り値を持たない
edge-020	api-001	responds	type-002	GET APIはTodo配列を返す
edge-021	api-002	responds	type-001	POST APIは作成されたTodoを返す
edge-022	api-003	responds	type-001	PATCH APIは更新されたTodoを返す
edge-023	api-004	responds	type-003	DELETE APIは戻り値を持たない
edge-024	type-001	maps-to	table-001	TypeScriptのTodo型はtodosテーブルに対応する
edge-025	type-007	maps-to	table-001	JavaのTodoEntityはtodosテーブルに対応する
```
