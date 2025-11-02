# llama.geta.hono

**コード生成は得意だが、ツール操作が苦手なモデルでも、XML形式での出力を強制することでツールが使えるようになる** Continue IDE向けプロキシサーバーです。

llama.cppで動作する14B程度のモデルに対して、BNF Grammarを使用してXML形式の出力を強制し、Continue IDEが期待するOpenAI互換のツール呼び出し形式に変換します。

## なぜこれが必要か？

多くの14B程度のオープンソースLLMは：

- ✅ **コード生成は得意** - 構文的に正しいコードを書ける
- ❌ **ツール操作は苦手** - 構造化されたツール呼び出しが不安定

このプロジェクトは **XML + BNF Grammar** でこの問題を解決します：

```
Grammar なし: {"name":"edit_file","args":...}  ← 形式が揺らぐ
↓
Grammar あり: <name>edit_file</name>...        ← 構造を強制
```

### XMLを使う理由

JSON でも Grammar 指定は可能ですが、XML の方が有利な点があります：

1. **oneOf不要**: ツール選択が単純な列挙型 `("edit_file" | "read_file" | ...)`
2. **確率調整が容易**: ツール名の部分だけ独立しているので、各ツールの呼び出し確率を個別に制御可能
3. **構造が明確**: 

```bnf
# XMLならシンプル
name ::= "<name>" ("edit_file" | "read_file" | "list_files") "</name>"

# JSONだと各ツールの完全な構造定義が必要（oneOf）
tool-call ::= "{\"name\":\"edit_file\",\"arguments\":" edit-args "}" | ...
```

## セットアップ

### 1. llama.cpp serverを起動

```bash
./llama-server -m models/qwen2.5-14b-instruct-q4_k_m.gguf -c 4096
```

### 2. プロキシサーバーを起動

```bash
npm install
cp .env.example .env
# .env を編集して LLAMA_SERVER_URL を設定

npm run dev  # 開発モード
# または
npm run build && npm start  # 本番モード
```

### 3. Continue IDEで設定

`~/.continue/config.json` に追加：

```json
{
  "models": [
    {
      "title": "Qwen2.5 14B (Local)",
      "provider": "openai",
      "model": "qwen2.5-14b",
      "apiBase": "http://localhost:3000/v1"
    }
  ]
}
```

これだけで、Continue IDEからローカルモデルでツールが使えます。

## 仕組み

```
1. Continue IDE → llama.geta.hono
  POST /v1/chat/completions (OpenAI互換形式)

2. llama.geta.hono
  ツール定義からBNF Grammarを動的生成
  メッセージをllama.cpp用プロンプトに変換
  Grammar付きでllama.cppにリクエスト

3. llama.cpp (14Bモデル)
  Grammarに従ってXML形式で出力:
  <tool_calls>
    <tool_call>
      <name>edit_file</name>
      <arguments>{"path": "..."}</arguments>
    </tool_call>
  </tool_calls>

4. llama.geta.hono
  XMLをストリーミングでパース → OpenAI SSE形式に変換

5. Continue IDE
  ツール実行 → ファイル編集など
```

## 環境変数

| 変数 | デフォルト | 説明 |
|------|-----------|------|
| `LLAMA_SERVER_URL` | `http://localhost:8080` | llama.cppサーバーURL |
| `PORT` | `3000` | プロキシサーバーポート |
| `TEMPERATURE` | `0.3` | 温度パラメータ |
| `MAX_TOKENS` | `2048` | 最大トークン数 |
| `ENABLE_TOOL_REASONING` | `true` | ツール呼び出し理由を含める |

## デバッグ

Continue IDEのリクエストをログ出力：

```json
// ~/.continue/config.json で apiBase を変更
{
  "apiBase": "http://localhost:3000/test/v1"  // /test を追加
}
```

## 動作確認済みモデル

- Phi-4

**推奨**: 14B以上（パラメータ数が少ないとツール判断精度が低下）