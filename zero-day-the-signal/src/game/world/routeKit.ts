import type { RouteSample } from '../core/types'

/**
 * A road, as a line.
 *
 * A route is authored as a handful of waypoints and everything else is derived: the
 * tiles are painted by running a brush along the line, and the traffic drives along the
 * same line. That single source of truth is the whole reason this file exists — a road
 * typed as ASCII art and a set of traffic lanes typed as numbers WILL disagree about
 * where the road is the moment either one is edited, and the symptom is a car driving
 * down a garden.
 *
 * Corners are rounded, deliberately and aggressively. A hard 90° corner is what a car
 * with a steering wheel cannot take: it forces the driver to stop, point and go, which
 * is the driving model this game deliberately stopped using. An arc of a few tiles is
 * slow enough to be taken with the brakes feathered and wide enough that the outside of
 * the bend is a kerb you avoid rather than a wall you find.
 */

/** A corner, as authored: a waypoint, and how sharply to round it. */
export interface Waypoint {
  x: number
  y: number
  /** Tile radius of the arc through this corner. 0 or omitted means "straight through". */
  r?: number
  /**
   * How town-like the road is here: 1 streets and pavements, 0 woodland, anything
   * between in the suburbs. Interpolated along the route by distance, because the edge
   * of a town is a place and not a line.
   */
  town?: number
}

const CORNER_SEGMENTS = 6

/**
 * Expand authored waypoints into a dense polyline, arcs included.
 *
 * Each corner is replaced by a quarter arc that starts `r` before the corner and ends
 * `r` after it, which is exactly how a driver takes it: they leave one lane, sweep the
 * apex, and settle into the next. The arc is measured from the corner along each of the
 * two legs, so a corner between two perpendicular legs stays inside the same corridor
 * width the straight sections use.
 */
export function buildRoute(waypoints: readonly Waypoint[], step = 0.25): RouteSample[] {
  const corners: RouteSample[] = []
  let town = waypoints[0]?.town ?? 0

  for (let i = 0; i < waypoints.length; i++) {
    const wp = waypoints[i]!
    const radius = wp.r ?? 0
    const prev = waypoints[i - 1]
    const next = waypoints[i + 1]

    if (radius <= 0 || !prev || !next) {
      corners.push({ x: wp.x, y: wp.y, town: wp.town ?? town, at: 0, dir: 0 })
      town = wp.town ?? town
      continue
    }

    // Unit vectors along the incoming and outgoing legs.
    const inX = wp.x - prev.x
    const inY = wp.y - prev.y
    const outX = next.x - wp.x
    const outY = next.y - wp.y
    const inLen = Math.hypot(inX, inY) || 1
    const outLen = Math.hypot(outX, outY) || 1
    const r = Math.min(radius, inLen / 2, outLen / 2)

    const startX = wp.x - (inX / inLen) * r
    const startY = wp.y - (inY / inLen) * r
    const endX = wp.x + (outX / outLen) * r
    const endY = wp.y + (outY / outLen) * r
    const centreX = startX + (outX / outLen) * r
    const centreY = startY + (outY / outLen) * r

    // The arc sweeps from the direction of the corner's entrance to the direction of its
    // exit, taking the short way round. Corners in this game are always near 90°, so the
    // short way is the only way, and taking it explicitly avoids a whole class of bug.
    const from = Math.atan2(startY - centreY, startX - centreX)
    let to = Math.atan2(endY - centreY, endX - centreX)
    while (to - from > Math.PI) to -= Math.PI * 2
    while (to - from < -Math.PI) to += Math.PI * 2

    const fromTown = wp.town ?? town
    for (let s = 0; s <= CORNER_SEGMENTS; s++) {
      const t = s / CORNER_SEGMENTS
      const angle = from + (to - from) * t
      corners.push({
        x: centreX + Math.cos(angle) * r,
        y: centreY + Math.sin(angle) * r,
        town: fromTown,
        at: 0,
        dir: 0,
      })
    }
    town = fromTown
  }

  // Resample at a fixed stride and accumulate distance, so anything downstream can ask
  // "where am I along the road" without knowing anything about corners.
  const out: RouteSample[] = []
  let travelled = 0
  let previous: RouteSample | null = null
  for (const corner of corners) {
    if (!previous) {
      previous = corner
      out.push({ ...corner, at: 0, dir: 0 })
      continue
    }
    const leg = Math.hypot(corner.x - previous.x, corner.y - previous.y)
    const steps = Math.max(1, Math.ceil(leg / step))
    for (let s = 1; s <= steps; s++) {
      const t = s / steps
      const townAt = previous.town + (corner.town - previous.town) * t
      travelled += leg / steps
      out.push({
        x: previous.x + (corner.x - previous.x) * t,
        y: previous.y + (corner.y - previous.y) * t,
        town: townAt,
        at: travelled,
        dir: Math.atan2(corner.y - previous.y, corner.x - previous.x),
      })
    }
    previous = corner
  }
  return out
}

/**
 * The point `distance` tiles along the route, and the direction it is heading.
 *
 * Linear in a scan rather than binary on a lookup: this is called once per traffic car
 * per frame, the arrays are a few thousand entries, and the cars march monotonically so
 * the hot branch is always the first few samples. A tree would be faster in theory and
 * would have to be kept in sync with a polyline that is derived, not authored.
 */
export function pointAt(route: readonly RouteSample[], distance: number): { x: number; y: number; dir: number } {
  const last = route.length - 1
  if (last <= 0) return { x: route[0]?.x ?? 0, y: route[0]?.y ?? 0, dir: 0 }
  const total = route[last]!.at
  const wanted = distance < 0 ? 0 : distance > total ? total : distance

  let index = 1
  while (index < last && route[index]!.at < wanted) index++
  const a = route[index - 1]!
  const b = route[index]!
  const span = b.at - a.at || 1
  const t = (wanted - a.at) / span
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    dir: Math.atan2(b.y - a.y, b.x - a.x),
  }
}

/** How far the route runs, in tiles. */
export function routeLength(route: readonly RouteSample[]): number {
  return route[route.length - 1]?.at ?? 0
}

/**
 * Where a point sits relative to the route: how far along it, and how far to the right
 * of someone travelling that way.
 *
 * This is what lets a room author a traffic lane as "along this bit of road" instead of
 * as a list of numbers nobody can check, and what lets traffic be asked "is that car
 * ahead of you?" on a road that turns four times. The search is a scan rather than a
 * lookup: it runs a handful of times per frame against a few thousand samples, and a
 * spatial index over a derived polyline is exactly the kind of thing that quietly stops
 * matching the thing it indexes.
 *
 * "Right" is the driver's right, which in screen space (y down) is the forward direction
 * turned a quarter turn clockwise: (-sin, cos). A lane is authored with that convention
 * and a car is placed with it, so the two can never disagree about which side of the
 * road a lane is on.
 */
export function projectRoute(
  route: readonly RouteSample[],
  x: number,
  y: number,
): { at: number; offset: number; dir: number } {
  let best = Infinity
  let at = 0
  let dir = 0
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1]!
    const b = route[i]!
    const dx = b.x - a.x
    const dy = b.y - a.y
    const length2 = dx * dx + dy * dy || 1
    let t = ((x - a.x) * dx + (y - a.y) * dy) / length2
    if (t < 0) t = 0
    else if (t > 1) t = 1
    const px = a.x + dx * t
    const py = a.y + dy * t
    const dist2 = (x - px) * (x - px) + (y - py) * (y - py)
    if (dist2 < best) {
      best = dist2
      at = a.at + (b.at - a.at) * t
      dir = Math.atan2(dy, dx)
    }
  }
  return { at, offset: sideAt(route, at, x, y), dir }
}

/** Signed distance to the driver's right of the route, at `at` tiles along it. */
export function sideAt(route: readonly RouteSample[], at: number, x: number, y: number): number {
  const here = pointAt(route, at)
  const dx = x - here.x
  const dy = y - here.y
  return dx * -Math.sin(here.dir) + dy * Math.cos(here.dir)
}
