import { join } from "path";
import { homedir } from "os";

const TOKEN_PATH = join(homedir(), ".config", "dqd", "token.json");

export interface TokenData {
  access_token: string;
  refresh_token: string;
  expires_at: number; // unix ms
}

export async function loadToken(): Promise<TokenData | null> {
  const file = Bun.file(TOKEN_PATH);
  if (!(await file.exists())) return null;
  return file.json();
}

export async function saveToken(data: TokenData): Promise<void> {
  await Bun.write(TOKEN_PATH, JSON.stringify(data, null, 2));
}

export async function refreshToken(data: TokenData): Promise<TokenData> {
  const res = await fetch("https://platform.dongqiudi.com/open/oauth/token/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: data.refresh_token }),
  });
  const json = await res.json() as any;
  if (json.code !== 0) throw new Error(`刷新 token 失败: ${json.message}`);
  const next: TokenData = {
    access_token: json.data.access_token,
    refresh_token: json.data.refresh_token,
    expires_at: Date.now() + json.data.expires_in * 1000,
  };
  await saveToken(next);
  return next;
}

// 返回有效的 access_token，过期自动刷新；无 token 则抛出
export async function getValidToken(): Promise<string> {
  let token = await loadToken();
  if (!token) throw new Error("未登录，请先运行登录命令");
  // 提前 5 分钟刷新
  if (Date.now() > token.expires_at - 5 * 60 * 1000) {
    token = await refreshToken(token);
  }
  return token.access_token;
}
