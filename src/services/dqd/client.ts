import { refreshToken, saveToken, type TokenData } from "./auth/token";

const BASE_URL = "https://platform.dongqiudi.com/open";

// 返回刷新后的 token（如过期），未过期返回原 token
export async function ensureValidToken(token: TokenData): Promise<TokenData> {
  if (Date.now() > token.expires_at - 5 * 60 * 1000) {
    const next = await refreshToken(token);
    await saveToken(next);
    return next;
  }
  return token;
}

// tool 调用时传入 state.dqdToken，返回 [data, 可能更新的 token]
export async function dqdFetch(
  token: TokenData,
  path: string,
  options: RequestInit = {}
): Promise<[any, TokenData]> {
  const validToken = await ensureValidToken(token);
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${validToken.access_token}`,
      ...options.headers,
    },
  });
  const json = await res.json() as any;
  if (json.code !== 0) throw new Error(`DQD API 错误 [${json.code}]: ${json.message}`);
  return [json.data, validToken];
}
