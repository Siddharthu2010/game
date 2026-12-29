import { TILE_META } from '../../core/types'
import type { RoomDef } from '../../core/types'

/**
 * Authoring checks for a room, run once at import.
 *
 * Rooms are data, and data does not type-check: a row one character short, a letter
 * with no legend entry, or a spawn dropped inside a wall are all invisible to
 * TypeScript and all produce a room you cannot finish walking across. Warning here,
 * with the row and the character named, turns a debugging session into a console
 * line. `lobby.ts` predates this and carries its own copy.
 */
export function validateRoom(def: RoomDef): void {
  const problems: string[] = []

  def.rows.forEach((row, index) => {
    if (row.length !== def.width) {
      problems.push(`row ${index} is ${row.length} chars, expected ${def.width}`)
    }
    for (const ch of row) {
      if (!(ch in def.legend)) problems.push(`row ${index} uses unmapped char "${ch}"`)
    }
  })

  const solidAt = (tx: number, ty: number): boolean => {
    const ch = def.rows[ty]?.[tx]
    if (ch === undefined) return true
    const key = def.legend[ch]
    return key === undefined || TILE_META[key].solid
  }

  for (const [name, spawn] of Object.entries(def.spawns)) {
    if (spawn.x < 0 || spawn.y < 0 || spawn.x >= def.width || spawn.y >= def.height) {
      problems.push(`spawn "${name}" at (${spawn.x}, ${spawn.y}) is outside the room`)
      continue
    }
    if (solidAt(spawn.x, spawn.y)) {
      problems.push(`spawn "${name}" at (${spawn.x}, ${spawn.y}) is on a solid tile`)
    }
  }

  for (const item of def.interactables) {
    const w = item.span?.w ?? 1
    const h = item.span?.h ?? 1
    for (let ty = item.y; ty < item.y + h; ty++) {
      for (let tx = item.x; tx < item.x + w; tx++) {
        if (!solidAt(tx, ty)) continue
        problems.push(
          `interactable "${item.id}" has its trigger on a solid tile ` +
            `(${tx}, ${ty}) — nobody can stand there to use it`,
        )
      }
    }
  }

  for (const exit of def.exits) {
    if (solidAt(exit.x, exit.y)) {
      problems.push(`exit to ${exit.toRoom} is on a solid tile (${exit.x}, ${exit.y})`)
    }
  }

  if (problems.length > 0) {
    console.warn(`[ZeroDay] room "${def.meta.id}" has problems:\n` + problems.join('\n'))
  }
}
