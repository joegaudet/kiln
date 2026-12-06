import { Enum } from '@real-enums/core'

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== 'object' || value === null) return false
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/**
 * A payload for IPC: each enum becomes its value (rebuild plan FR-7). An enum is a String object
 * of its own class, and the structured clone of IPC keeps neither the class nor the primitive,
 * so the main process would get an object where it checks a string.
 */
export function toWire(value: unknown): unknown {
  if (value instanceof Enum) return value.value
  if (Array.isArray(value)) return value.map(toWire)
  if (isPlainObject(value))
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, toWire(item)]))
  return value
}
