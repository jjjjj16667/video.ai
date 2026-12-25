# 動画API接続の土台

このWorkerは、既存サイトの`AIEngine.generateVideo(prompt)`から呼び出す動画APIの入口です。フロントエンドの使い方（`{ type: "video", prompt }`を送り、`{ videoUrl }`を受け取る形）は維持しています。チャットと画像生成は従来のWorkerを使い続けます。

**現時点ではGPUや動画生成サービスに接続していません。** APIの入口、ログイン確認、後でプロバイダーを接続するための安全な秘密情報の置き場所までの土台です。プロバイダー未設定時は`video_provider_not_configured`を返し、成功したように見せかけません。無料枠を増やすためのアカウント迂回には対応しません。

## Cloudflare Workerを公開する

1. Cloudflare Dashboardで新しいWorkerを作り、`worker/index.js`の内容をWorkerコードエディターに貼り付ける（またはWranglerで`worker/wrangler.toml`を使ってデプロイする）。
2. WorkerのSettings → Variables and Secretsに次を登録する。`*_KEY`や`*_TOKEN`など秘密情報はSecretとして保存し、GitHubやブラウザコードへ書かない。
   - `APP_ORIGIN`: サイトの完全なOrigin（例: `https://your-site.example`。末尾の`/`なし）
   - `SUPABASE_URL`: Supabase Project URL
   - `SUPABASE_ANON_KEY`: Supabaseの公開anon/publishable key
   - `ALLOWED_USER_ID`: 自分のSupabaseユーザーUUID。これにより自分以外のログインユーザーを拒否する
   - `VIDEO_PROVIDER_URL`: 後で選ぶ動画APIのHTTPSエンドポイント
   - `VIDEO_PROVIDER_TOKEN`: そのAPIの秘密トークン
3. `VIDEO_PROVIDER_URL`と`VIDEO_PROVIDER_TOKEN`は、接続先APIが決まり、応答形式がこの契約に合うまでは設定しない。接続先は`POST { "prompt": "..." }`を受け取り、生成完了後に`{ "videoUrl": "https://..." }`を返す必要がある。ジョブIDを返して後でポーリングするAPIは、個別のアダプター実装が必要。
4. Workerの`/health`にアクセスし、`{"ok":true}`が返ることを確認する。
5. サイトの`index.html`で`ai-engine.js`より前に、WorkerのURLを指定する設定を追加する。

```html
<script>window.AI_VIDEO_API_URL = "https://YOUR-WORKER.workers.dev/";</script>
<script src="ai-engine.js"></script>
```

現状のコードはこの設定がない場合、従来の動画Workerへフォールバックするため、既存の動作を変えません。新しいWorkerへ接続する場合は、ログイン中のSupabaseセッションをBearer tokenで送ります。WorkerはSupabaseにトークンを照会し、`ALLOWED_USER_ID`と一致する自分のアカウントだけ許可します。

## 制限と次の段階

Worker自体は動画生成を行わず、GPUも提供しません。無料/有料の動画APIまたは自分が利用できるGPUサービスを決めた後、そのAPIの仕様に合わせてWorkerのprovider adapterを追加します。プロバイダーAPIの利用枠はそのサービスの規約に従います。実際にプロバイダーを有効化する前に、Cloudflare側でもレート制限を設定してください。
