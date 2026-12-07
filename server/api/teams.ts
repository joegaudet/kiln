// GET /teams, the teams of the user (Kiln Tracker WI-13), as a Vercel function.
import { startServer } from '../src/start.ts'
import { withoutApiPrefix } from '../src/vercel.ts'

const handler = async (request: Request) => withoutApiPrefix(await startServer())(request)

export const GET = handler
export const OPTIONS = handler
