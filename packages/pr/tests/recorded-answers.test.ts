import { describe, expect, it } from 'vitest'
import { ListAnswerValue, PrAnswerValue, readValue } from '@kiln/github'
import {
  latticeLinks,
  listAnswer,
  listNode,
  perfListNodes,
  prAnswer,
  stack12Nodes,
} from '@kiln/host'
import { LinksFileValue } from '@kiln/stacks'

// Each recorded answer of the tests and the stories reads as a value with no dropped node
// (rebuild WI-6). A change of a value class that refuses a real answer fails here first.
describe('the recorded answers of GitHub', () => {
  const lists = {
    'stack #12': stack12Nodes(),
    'a single pull request': [listNode({ number: 7 })],
    'the 100 pull requests of NFR-5': perfListNodes(),
    'a list with no stack data': stack12Nodes().map(node => ({
      ...node,
      stack: undefined,
      stackEntry: undefined,
    })),
  }

  for (const [name, nodes] of Object.entries(lists)) {
    it(`reads the list answer of ${name}`, () => {
      const { value, dropped } = readValue(ListAnswerValue, listAnswer(nodes).data)

      expect(dropped).toEqual([])
      expect(value.search.nodes).toHaveLength(nodes.length)
    })
  }

  for (const number of [224, 226, 229, 231]) {
    it(`reads the PR answer of #${number}`, () => {
      const { value, dropped } = readValue(PrAnswerValue, prAnswer()({ number }).data)

      expect(dropped).toEqual([])
      expect(value.repository?.pullRequest?.number).toBe(number)
    })
  }

  it('reads links.json of the Lattice knowledge base', () => {
    const { value, dropped } = readValue(LinksFileValue, latticeLinks())

    expect(dropped).toEqual([])
    expect(Object.keys(value.items)).toHaveLength(2)
    expect(Object.keys(value.pages)).toHaveLength(3)
  })
})
