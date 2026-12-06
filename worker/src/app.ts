// The GitHub App as itself: its JWT, and its slug and client ID. The same JWT as `polish app`
// of skillsaw (packages/cli/src/polish/app.ts, appJwt).
// REST: GET /app, https://docs.github.com/rest/apps/apps#get-the-authenticated-app
// (@octokit/openapi 24.0.0).
import { createSign } from 'node:crypto'

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')

/** The RS256 JWT of the app: from 60 s ago (for clock drift) to 9 min from now (GitHub permits 10). */
export function appJwt(appId: number, privateKey: string, nowMs: number): string {
  const t = Math.floor(nowMs / 1000)
  const data = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iat: t - 60, exp: t + 540, iss: String(appId) })}`
  return `${data}.${createSign('RSA-SHA256').update(data).sign(privateKey, 'base64url')}`
}
