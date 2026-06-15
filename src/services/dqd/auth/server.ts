import { saveToken, type TokenData } from "./token";

const APPID = process.env.DQD_APPID!;
const APP_SECRET = process.env.DQD_APP_SECRET!;
const REDIRECT_URI = "http://localhost:9876/callback";

// 打开浏览器，启动本地回调 server，完成 OAuth 流程，返回 token
export async function startOAuthFlow(apiName: string): Promise<TokenData> {
  const state = Math.random().toString(36).slice(2);
  const authUrl =
    `https://platform.dongqiudi.com/open/oauth/authorize` +
    `?appid=${APPID}&api_name=${apiName}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&state=${state}`;

  console.log(`\n请在浏览器中完成登录授权：\n${authUrl}\n`);
  // macOS 自动打开浏览器
  Bun.$`open ${authUrl}`.catch(() => {});

  return new Promise((resolve, reject) => {
    const server = Bun.serve({
      port: 9876,
      async fetch(req) {
        const url = new URL(req.url);
        if (url.pathname !== "/callback") return new Response("Not found", { status: 404 });

        const code = url.searchParams.get("code");
        const retState = url.searchParams.get("state");

        if (!code || retState !== state) {
          reject(new Error("回调参数无效"));
          server.stop();
          return new Response("授权失败，请关闭此页面", { status: 400 });
        }

        try {
          const token = await exchangeCode(code);
          resolve(token);
          server.stop();
          return new Response("授权成功！请返回终端继续操作。");
        } catch (e) {
          reject(e);
          server.stop();
          return new Response("换取 token 失败", { status: 500 });
        }
      },
    });
  });
}

async function exchangeCode(code: string): Promise<TokenData> {
  const res = await fetch("https://platform.dongqiudi.com/open/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ appid: APPID, app_secret: APP_SECRET, code, grant_type: "authorization_code" }),
  });
  const json = await res.json() as any;
  if (json.code !== 0) throw new Error(`换取 token 失败: ${json.message}`);
  const token: TokenData = {
    access_token: json.data.access_token,
    refresh_token: json.data.refresh_token,
    expires_at: Date.now() + json.data.expires_in * 1000,
  };
  await saveToken(token);
  return token;
}
