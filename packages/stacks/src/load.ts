// Loads one list (FR-5): the list query, then the restack query for the pull requests on it,
// then the groups. The caller gives the GraphQL call of one account, so the same code runs with
// DesktopHost, WebHost and FakeHost. Two queries for each refresh (NFR-6).
import {
  LIST_QUERY,
  listSearch,
  readRestack,
  restackQuery,
  type GraphQLAnswer,
  type ListData,
  type ListKind,
  type ListNode,
  type RateLimit,
  type RestackItem,
} from '@kiln/github'
import { fromListNodes } from './from-github.ts'
import { groupPullRequests, type Group } from './groups.ts'

export type GraphQLCall = (
  query: string,
  variables: Record<string, unknown>,
) => Promise<GraphQLAnswer<unknown>>

export interface LoadedList {
  /** The login of the account that the list is for. */
  login: string
  groups: Group[]
  /** The notice of a list with no stack data, or null. */
  notice: string | null
  /** True when the search has more pull requests than one page. */
  more: boolean
  /** The points of the last answer. */
  rateLimit: RateLimit | null
}

/** The pull requests of one page. 50 keeps the cost of the list query low (NFR-6). */
export const PAGE_SIZE = 50

export async function loadList(graphql: GraphQLCall, kind: ListKind): Promise<LoadedList> {
  const list = (await graphql(LIST_QUERY, {
    search: listSearch(kind),
    first: PAGE_SIZE,
    after: null,
  })) as GraphQLAnswer<ListData>
  const nodes = list.data.search.nodes

  const items = nodes.filter(isOpenSameRepo).map(restackItem)
  let behindBy = new Map<string, number | null>()
  let rateLimit = list.rateLimit
  if (items.length > 0) {
    const { query, variables } = restackQuery(items)
    const restack = await graphql(query, variables)
    behindBy = readRestack(items, restack.data as Parameters<typeof readRestack>[1])
    rateLimit = restack.rateLimit ?? rateLimit
  }

  const { groups, notice } = groupPullRequests(fromListNodes(nodes, behindBy))
  return {
    login: list.data.viewer.login,
    groups,
    notice,
    more: list.data.search.pageInfo.hasNextPage,
    rateLimit,
  }
}

/** The head of a fork is in another repo, so the compare of its base repo cannot find it. */
function isOpenSameRepo(node: ListNode | Record<string, never>): node is ListNode {
  return 'id' in node && node.state === 'OPEN' && !node.isCrossRepository
}

function restackItem(node: ListNode): RestackItem {
  const [owner = '', repo = ''] = node.repository.nameWithOwner.split('/')
  return { key: node.id, owner, repo, base: node.baseRefName, head: node.headRefName }
}
