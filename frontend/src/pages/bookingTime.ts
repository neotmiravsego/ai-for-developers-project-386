import type { Slot } from '../api/generated'

export function formatCalendarDate(date: string): string {
  const parts = date.split('-')
  if (parts.length !== 3) {
    return date
  }
  const [year, month, day] = parts
  return `${day}.${month}.${year}`
}

function slotEndpoint(value: string): { time: string; offset: string } {
  return { time: value.slice(11, 16), offset: value.slice(19) }
}

export function formatSlot(slot: Slot): string {
  const start = slotEndpoint(slot.start)
  const end = slotEndpoint(slot.end)
  if (start.offset === end.offset) {
    return `${start.time}–${end.time} UTC${start.offset}`
  }
  return `${start.time} UTC${start.offset} – ${end.time} UTC${end.offset}`
}
