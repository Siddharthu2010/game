import type { ExitDef, RoomDef, RoomId, Vec2 } from '../../core/types'
import { homeRoom } from './home'
import { lobbyRoom } from './lobby'
import { roadRoom } from './road'
import { streetRoom } from './street'

/**
 * Room registry. Rooms are pure data (see `lobby.ts`); adding one means writing the
 * file and adding a line here.
 *
 * Deliberately THIN. Spatial queries — which tile is solid, what is under the
 * player's feet, what can be used from here — all belong to `core/Tilemap`, which
 * builds them once per room. Duplicating them here would give the game two answers
 * to the same question.
 *
 * Only `lobby` is authored for the vertical slice. The other five RoomIds are legal
 * in exits and staging so a room can point at a neighbour that does not exist yet;
 * `getRoom` warns once and returns null so the caller can refuse the transition
 * instead of black-screening mid-scene.
 */

const ROOMS: Partial<Record<RoomId, RoomDef>> = {
  lobby: lobbyRoom,
  street: streetRoom,
  road: roadRoom,
  home: homeRoom,
}

export const START_ROOM: RoomId = 'lobby'

/** Every room that is actually authored. */
export function builtRooms(): RoomId[] {
  return Object.keys(ROOMS) as RoomId[]
}

export function isBuilt(roomId: RoomId): boolean {
  return ROOMS[roomId] !== undefined
}

const warned = new Set<string>()

export function getRoom(roomId: RoomId): RoomDef | null {
  const room = ROOMS[roomId]
  if (room) return room
  if (!warned.has(roomId)) {
    warned.add(roomId)
    console.warn(
      `[ZeroDay] room "${roomId}" is referenced but not authored yet. ` +
        `Built: ${builtRooms().join(', ') || 'none'}.`,
    )
  }
  return null
}

/** The tile a named spawn sits on, falling back to the room's entry spawn. */
export function spawnPoint(room: RoomDef, name: string): Vec2 {
  const point = room.spawns[name] ?? room.spawns[room.entrySpawn]
  if (!point) {
    console.warn(`[ZeroDay] room "${room.meta.id}" has no spawn "${name}" and no entrySpawn`)
    return { x: 1, y: 1 }
  }
  return point
}

/** The doorway the player is standing on, if any. Exits fire from the tile. */
export function exitAt(room: RoomDef, tile: Vec2): ExitDef | null {
  return room.exits.find((exit) => exit.x === tile.x && exit.y === tile.y) ?? null
}
