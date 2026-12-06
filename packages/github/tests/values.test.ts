import { describe, expect, it } from 'vitest'
import {
  bool,
  defineValue,
  entries,
  httpsUrl,
  list,
  nodes,
  num,
  one,
  orMissing,
  orNull,
  poly,
  readValue,
  searchNodes,
  text,
  UnreadableAnswer,
} from '@kiln/github'

// Small wire types, so each test shows one rule of the values (rebuild WI-6, DEC-9).
interface Author {
  login: string
}
interface Item {
  id: string
  size: number
  done: boolean
  author: Author | null
  note?: string
}
interface Page {
  viewer: Author
  items: { nodes: Item[] }
}

const AuthorValue = defineValue<Author>('test-author', { login: text() })
const ItemValue = defineValue<Item>('test-item', {
  id: text(),
  size: num(),
  done: bool(),
  author: orNull(one(AuthorValue)),
  note: orMissing(text()),
})
const ItemsValue = defineValue<Page['items']>('test-items', { nodes: nodes(one(ItemValue)) })
const PageValue = defineValue<Page>('test-page', {
  viewer: one(AuthorValue),
  items: one(ItemsValue),
})

const item = (id: string, fields: Partial<Item> = {}): Item => ({
  id,
  size: 1,
  done: false,
  author: { login: 'joegaudet' },
  ...fields,
})

describe('the values of the GitHub answers (rebuild WI-6)', () => {
  it('refuses a value class that does not match its wire type (a check of the types)', () => {
    const missing = () =>
      // @ts-expect-error: the class has no field note.
      defineValue<Item>('test-missing', {
        id: text(),
        size: num(),
        done: bool(),
        author: orNull(one(AuthorValue)),
      })
    const wrongType = () =>
      defineValue<Author>('test-wrong-type', {
        // @ts-expect-error: login is a string.
        login: num(),
      })
    const notNull = () =>
      defineValue<Item>('test-not-null', {
        id: text(),
        size: num(),
        done: bool(),
        // @ts-expect-error: GitHub can send null for author.
        author: one(AuthorValue),
        note: orMissing(text()),
      })

    expect([missing, wrongType, notNull]).toHaveLength(3)
  })

  it('reads each field of a raw answer, and a value cannot change', () => {
    const { value, dropped } = readValue(PageValue, {
      viewer: { login: 'joegaudet' },
      items: { nodes: [item('a', { note: 'first', author: null })] },
    })

    expect(dropped).toEqual([])
    expect(value.viewer.login).toBe('joegaudet')
    const [first] = value.items.nodes
    expect(first).toMatchObject({ id: 'a', size: 1, done: false, author: null, note: 'first' })
    expect(() => {
      ;(first as { id: string }).id = 'b'
    }).toThrow(TypeError)
  })

  it('drops a bad node with one report, and keeps the others', () => {
    const bad = { ...item('b'), size: 'two' }
    const { value, dropped } = readValue(PageValue, {
      viewer: { login: 'joegaudet' },
      items: { nodes: [item('a'), bad, item('c'), null] },
    })

    expect(value.items.nodes.map(node => node.id)).toEqual(['a', 'c'])
    expect(dropped).toHaveLength(1)
    expect(String((dropped[0]!.error as Error).message)).toContain('size')
  })

  it('drops a node that has no required field', () => {
    const { id: _id, ...noId } = item('b')

    const { value, dropped } = readValue(PageValue, {
      viewer: { login: 'joegaudet' },
      items: { nodes: [noId, item('c')] },
    })

    expect(value.items.nodes.map(node => node.id)).toEqual(['c'])
    expect(dropped).toHaveLength(1)
  })

  it('counts the drops of each read, also when two reads get the same raw answer', () => {
    const raw = { viewer: { login: 'joegaudet' }, items: { nodes: [item('a'), { id: 'b' }] } }

    expect(readValue(PageValue, raw).dropped).toHaveLength(1)
    expect(readValue(PageValue, raw).dropped).toHaveLength(1)
  })

  it('refuses an answer when a field outside the lists is bad', () => {
    expect(() => readValue(PageValue, { viewer: {}, items: { nodes: [] } })).toThrow(
      UnreadableAnswer,
    )
    expect(() => readValue(PageValue, { viewer: {}, items: { nodes: [] } })).toThrow(
      'viewer.login: required',
    )
    expect(() => readValue(PageValue, null)).toThrow(UnreadableAnswer)
  })

  it('keeps the empty object of a search result that is not a pull request, with no report', () => {
    interface Search {
      nodes: (Item | Record<string, never>)[]
    }
    const SearchValue = defineValue<Search>('test-search', { nodes: searchNodes(one(ItemValue)) })

    const { value, dropped } = readValue(SearchValue, { nodes: [item('a'), {}] })

    expect(value.nodes.map(node => ('id' in node ? node.id : 'empty'))).toEqual(['a', 'empty'])
    expect(dropped).toEqual([])
  })

  it('reads each node of a union with the class of its __typename, and drops an unknown type', () => {
    type Event =
      | { __typename: 'Opened'; actor: string }
      | { __typename: 'Closed'; actor: string; reason: string }
    const EventsValue = defineValue<{ nodes: Event[] }>('test-events', {
      nodes: nodes(
        poly<Event>({
          Opened: defineValue<Extract<Event, { __typename: 'Opened' }>>('test-opened', {
            __typename: text(),
            actor: text(),
          }),
          Closed: defineValue<Extract<Event, { __typename: 'Closed' }>>('test-closed', {
            __typename: text(),
            actor: text(),
            reason: text(),
          }),
        }),
      ),
    })

    const { value, dropped } = readValue(EventsValue, {
      nodes: [
        { __typename: 'Opened', actor: 'joegaudet' },
        { __typename: 'Moved', actor: 'joegaudet' },
        { __typename: 'Closed', actor: 'joegaudet', reason: 'done' },
      ],
    })

    expect(value.nodes.map(node => node.__typename)).toEqual(['Opened', 'Closed'])
    const closed = value.nodes[1]!
    expect(closed.__typename === 'Closed' && closed.reason).toBe('done')
    expect(dropped).toHaveLength(1)
    expect(String((dropped[0]!.error as Error).message)).toContain('Moved')
  })

  it('drops a bad entry of a record, and keeps the others', () => {
    const LinksValue = defineValue<{ items: Record<string, string[]> }>('test-record', {
      items: entries(list(text())),
    })

    const { value, dropped } = readValue(LinksValue, {
      items: { a: ['FR-1'], b: [7], c: [] },
    })

    expect(Object.keys(value.items)).toEqual(['a', 'c'])
    expect(dropped).toHaveLength(1)
  })

  it('reads only an https URL', () => {
    const LinkValue = defineValue<{ url: string }>('test-link', { url: httpsUrl() })
    const LinksValue = defineValue<{ links: Record<string, { url: string }> }>('test-links', {
      links: entries(one(LinkValue)),
    })

    const { value, dropped } = readValue(LinksValue, {
      links: {
        good: { url: 'https://linear.app/workbench/issue/{id}' },
        script: { url: 'javascript:alert(1)' },
        plain: { url: 'http://example.com' },
        broken: { url: 'not a url' },
      },
    })

    expect(Object.keys(value.links)).toEqual(['good'])
    expect(dropped).toHaveLength(3)
  })
})
