import { getNode } from '../engine/storyEngine'
import { storyGraph } from '../content'
import { Alarm } from './effects/Alarm'
import { Lighting } from './effects/Lighting'
import { Camera } from './core/Camera'
import { GameLoop } from './core/GameLoop'
import { Input } from './core/Input'
import { Renderer, type DrawableEntity } from './core/Renderer'
import { Tilemap } from './core/Tilemap'
import { CAR_HALF, TILE } from './core/types'
import type {
  ActiveWindow,
  Direction,
  InputAction,
  InteractAction,
  InteractableDef,
  LightPreset,
  Prompt,
  Rect,
  RoomDef,
  RoomId,
  SignalState,
  SpriteRegistry,
  Vec2,
  WindowContent,
  WorldBridge,
  WorldSnapshot,
} from './core/types'
import { useGameStore } from '../store/gameStore'
import { Npc, Player, tileToWorldCentre, tileToWorldFeet } from './world/entities'
import { DriveDirector } from './world/driving'
import type { DriveCommand, DriveEvents } from './world/driving'
import { CAR_MAX_SPEED, DIRECTION_STEP } from './world/driving'
import { exitAt, getRoom, spawnPoint, START_ROOM } from './world/rooms'
import { stagingFor } from './world/beats'
import type { NodeStaging } from './world/beats'

/**
 * GameWorld — the orchestrator, and the only object that owns the loop.
 *
 * Responsibilities, in order of how much they matter:
 *  1. Move the player and keep the world consistent.
 *  2. PERFORM the story. The script lives in `content/episode*.ts`; `world/beats.ts`
 *     says where each node happens and how the room feels. This file joins them.
 *  3. Publish an immutable snapshot to React.
 *
 * Boundaries that must not erode:
 *  - React owns the DOM. This file never touches it except through the canvas.
 *  - The story graph is the only source of truth for what happens next. The world
 *    calls store actions and reads the resulting node; it never invents plot.
 *  - Persistence happens on room changes and story beats, never per frame.
 */

export interface GameWorldOptions {
  /** Baked art. Injected so the world can be built and tested without the art module. */
  registry: SpriteRegistry
  reducedMotion?: boolean
}

/** A walker with no input. Reused so a locked frame does not allocate. */
const STILL = { x: 0, y: 0 } as const

/**
 * Reduced motion does not take the drive away — the road, the signals and the traffic
 * ARE the scene, and removing a scene because someone cannot watch scrolling tarmac is
 * not an accommodation. It slows the car instead, which removes the scroll and keeps
 * the drive.
 */
const REDUCED_SPEED_SCALE = 0.5

/** How far ahead of a moving car the camera looks, at full speed, in art pixels. */
const CAMERA_LEAD_PX = TILE * 3

export class GameWorld implements WorldBridge {
  /* --- engine --- */
  private readonly input = new Input()
  private readonly camera = new Camera(1, 1, 1)
  private readonly alarm = new Alarm()
  private readonly lighting = new Lighting()
  private readonly loop: GameLoop
  private renderer: Renderer | null = null
  /** The canvas the current renderer is bound to, so remounts rebind correctly. */
  private canvas: HTMLCanvasElement | null = null
  private readonly registry: SpriteRegistry

  /* --- world --- */
  private room: RoomId = START_ROOM
  private map: Tilemap
  private player: Player
  private npcs: Npc[] = []
  /** Reused every frame. Sized on room load so the draw loop allocates nothing. */
  private drawable: DrawableEntity[] = []

  /* --- driving --- */
  /**
   * True while the BODY the player is controlling is a car. It is a property of the
   * room (`RoomDef.drive`), never of the story: a road is only ever experienced from
   * the driver's seat, which is what makes a reload in the middle of a drive heal
   * itself — you are put back in the car at the start of the road to drive it again,
   * instead of standing stranded on Route 9 with no wheels.
   */
  private driving = false
  private director: DriveDirector | null = null
  /** The car and the person, in the same reused box, for the camera and the snapshot. */
  private readonly body: Vec2 = { x: 0, y: 0 }
  /** The camera's target: the body, led ahead in the direction of travel. */
  private readonly camTarget: Vec2 = { x: 0, y: 0 }
  /** The aspect that was actually being ignored, so the objective can name it. */
  private lastViolation: SignalState | null = null
  /** Held-state read once per frame and handed to the director. Never reallocated. */
  private readonly driveCommand: DriveCommand = {
    throttle: false,
    brake: false,
    steer: 0,
  }
  /**
   * The room whose beat waits at the far end of the drive. Set when a drive starts and
   * cleared when the player walks in, which is what makes ARRIVING the thing that ends
   * the beat — not a timer, not a button, and not a window over the scene.
   */
  private travelTarget: RoomId | null = null
  private subtitle: string | null = null
  private reducedMotion = false

  /* --- story performance --- */
  private objective = ''
  /** The mood actually on screen, which beats can change independently of the room. */
  private light: LightPreset = 'evening'
  /** Node id we last applied staging for, so beats are applied exactly once. */
  private appliedNode = ''
  /**
   * Nodes whose cutscene this player has already seen since the world mounted. A
   * trigger that points at one of them answers with an idle line instead of a repeat
   * performance, which is both kinder and the only way to keep the verb key from
   * re-opening the scene the press just closed.
   */
  private readonly readNodes = new Set<string>()
  private dialogueOpen = false
  private window: ActiveWindow | null = null
  /** True when the current beat is waiting for the player to go somewhere. */
  private awaitingTravel = false

  /* --- react bridge --- */
  private snapshot: WorldSnapshot
  private readonly listeners = new Set<() => void>()
  private paused = false
  private mounted = false
  private disposed = false

  constructor(options: GameWorldOptions) {
    this.registry = options.registry
    this.reducedMotion = Boolean(options.reducedMotion)
    this.alarm.setReducedMotion(this.reducedMotion)
    this.lighting.setReducedMotion(this.reducedMotion)

    const roomDef = getRoom(START_ROOM)
    if (!roomDef) {
      throw new Error(`[ZeroDay] the starting room "${START_ROOM}" is not authored`)
    }
    this.map = new Tilemap(roomDef)
    this.npcs = roomDef.entities.map((spawn) => new Npc(spawn))
    const entry = roomDef.spawns[roomDef.entrySpawn] ?? { x: 1, y: 1 }
    this.player = new Player(tileToWorldFeet(entry.x, entry.y))
    this.rebuildDrawable()

    this.loop = new GameLoop(
      (dt) => this.update(dt),
      () => this.draw(),
    )

    const nodeId = useGameStore.getState().currentNodeId
    const staging = stagingFor(nodeId)
    this.objective = staging.objective
    this.setLight(staging.light ?? roomDef.meta.light)
    this.snapshot = this.buildSnapshot()
  }

  /* ============================ lifecycle ============================== */

  /**
   * React mounts the canvas; the renderer cannot exist before it does.
   *
   * Rebinding matters: React StrictMode mounts, unmounts and remounts, and a
   * renderer left holding the discarded canvas would silently draw to nothing.
   */
  mount(canvas: HTMLCanvasElement, cssWidth: number, cssHeight: number): void {
    if (this.renderer && this.canvas === canvas) {
      this.resize(cssWidth, cssHeight)
      return
    }
    this.renderer?.destroy()
    this.canvas = canvas
    this.renderer = new Renderer(canvas, this.registry)
    this.mounted = true
    this.resize(cssWidth, cssHeight)
    if (this.renderer) this.renderer.bakeFloorLayer(this.map)
    this.loop.start()
  }

  resize(cssWidth: number, cssHeight: number): void {
    if (!this.renderer) return
    // React reports a 0x0 box on the very first render, before layout. Computing
    // a zoom from it would produce 0 (or NaN) and bake a blank floor layer.
    if (cssWidth < TILE || cssHeight < TILE) return
    this.renderer.resize(cssWidth, cssHeight)
    const zoom = this.renderer.computeZoom()
    this.camera.resize(cssWidth, cssHeight, zoom)
    this.snapCamera()
  }

  setPaused(paused: boolean): void {
    this.paused = paused
    this.loop.setPaused(paused)
    // A paused world must not keep a direction held from a key that "released"
    // while an overlay had focus.
    if (paused) this.input.releaseAll()
  }

  /**
   * The OS reduced-motion setting can change mid-run. The alarm and the lighting
   * own their own calm variants, so this only forwards.
   */
  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced
    this.alarm.setReducedMotion(reduced)
    this.lighting.setReducedMotion(reduced)
  }

  /** Call `attach`-style wiring once the player begins or resumes a run. */
  syncFromSave(): void {
    const state = useGameStore.getState()
    const target = (state.roomId as RoomId) || START_ROOM
    if (target !== this.room) this.enterRoom(target, null, false)
    if (state.playerX > 0 && state.playerY > 0) {
      this.player.place({ x: state.playerX, y: state.playerY }, state.facing)
    }
    this.appliedNode = ''
    this.syncBeat()
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.loop.destroy()
    this.input.detach()
    this.renderer?.destroy()
    this.renderer = null
    this.listeners.clear()
  }

  /* ============================ WorldBridge ============================ */

  getSnapshot = (): WorldSnapshot => this.snapshot

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  closeWindow = (): void => {
    if (this.window && !this.window.closable) return
    this.window = null
    this.publish()
  }

  /** React tells us a window's story step resolved. The store already moved. */
  resolveWindow = (): void => {
    this.window = null
    this.appliedNode = '' // force the next beat to be applied
    this.publish()
  }

  /**
   * Close a story readout and move the beat on.
   *
   * A beat staged as `window` but with no puzzle on it — the sharing conversation,
   * the out-of-band call, the trail decision — is a document on a screen. Reading it
   * has to be enough to finish it, so every way of shutting that screen (the Continue
   * button, the ✕, Esc, the verb key) routes through here, exactly once. It only acts
   * on a readout that names a node, never on a mini-game or a prop's note, and it is
   * a no-op once the window is gone, so a double press cannot skip two beats.
   */
  continueStory = (): void => {
    const win = this.window
    if (!win || win.content.kind !== 'terminal' || !win.content.nodeId) return
    // Only the beat that OWNS this readout may be resolved by shutting it. A stale
    // keypress from the conversation that just ended must not also close a window the
    // player has not read: doing so jumped the story past the puzzle that window was
    // showing, which looked identical to "the game skipped the hub terminal".
    if (win.content.nodeId !== useGameStore.getState().currentNodeId) return
    this.window = null
    useGameStore.getState().advance()
    this.appliedNode = ''
    this.publish()
  }

  /**
   * An overlay (the dialogue box) answered the verb press currently in flight, so the
   * world must not also treat it as "use what I am standing on". See `Input.claimVerb`.
   */
  claimVerb = (): void => {
    this.input.claimVerb()
  }

  advanceDialogue = (): void => {
    const nodeId = useGameStore.getState().currentNodeId
    useGameStore.getState().advance()
    this.dialogueOpen = false
    // Seen now, not at arrival: a gated cutscene is only "read" once the player has
    // actually sat through it. Marking it earlier turned its own trigger into a
    // skip-the-scene switch, so the intro could never be played.
    this.readNodes.add(nodeId)
    this.appliedNode = ''
    this.publish()
  }

  /**
   * The touch dpad. Deliberately the ONLY way input enters from React: the world
   * has one key state, so a held direction cannot be stranded by an overlay that
   * took focus, and touch behaves exactly like the keyboard.
   */
  sendVirtualInput = (action: InputAction, down: boolean): void => {
    this.input.setVirtual(action, down)
  }

  /* ============================== update =============================== */

  private update(dt: number): void {
    if (this.disposed) return

    const uiOpen = this.uiOpen()
    const locked = uiOpen || this.paused

    // Movement is locked while a window or dialogue is open. Walking away from an
    // open terminal is the one thing that must NOT be possible mid-puzzle, and the
    // same rule keeps a car from being driven while you are supposedly reading.
    if (this.driving) this.updateDriving(dt, locked)
    else this.updateWalking(dt, locked)

    // Presses are ALWAYS consumed, even when the world cannot act on them. A latch
    // left pending while an overlay is open would fire the moment it closes, so
    // finishing a conversation would instantly re-trigger the thing you were
    // talking to. While an overlay owns the screen its own DOM handler uses the key.
    //
    // A press is offered to the world rather than taken: if a keydown listener in
    // React (the dialogue box) claims the same press, `claimVerb()` drops the offer
    // and the verb is spent. Only once every overlay has had its turn do we settle
    // what is still in flight, which is what keeps one keypress one verb.
    const pending = this.input.peekPendingVerb()
    if (pending === 'interact' || pending === 'cancel') this.input.settlePendingVerb()

    if (this.input.peekInteract()) {
      this.input.consumeInteract()
      if (!uiOpen) this.tryInteract()
      else this.continueStory() // reading a beat's screen is what finishes it
    }
    if (this.input.peekCancel()) {
      this.input.consumeCancel()
      // Cancelling a readout resolves it too: one screen, one outcome, whichever key
      // the player reaches for. Cancelling any other window just closes it.
      if (uiOpen) {
        this.continueStory()
        this.closeWindow()
      }
    }

    const world = this.map.worldSize()
    this.followCamera(dt, world.w, world.h)
    this.camera.update(dt)
    this.alarm.update(dt)
    this.lighting.update(dt)

    const shake = this.alarm.getShakeAmount()
    if (shake !== false) this.camera.setShake(typeof shake === 'number' ? shake : 4)

    if (!uiOpen) this.checkExit()
    this.syncBeat()
    this.checkAlarmDecay()

    // Persist position without writing on every frame: only when the player has
    // actually left a tile.
    this.maybeSavePosition()

    this.publish()
  }

  private draw(): void {
    if (!this.renderer || this.disposed) return
    // Refresh the pooled sprite keys each frame, then hand the renderer a
    // pre-sized list. No allocation in here.
    this.refreshDrawables()

    this.renderer.render({
      map: this.map,
      cameraOrigin: this.camera.getViewOrigin(),
      shake: this.camera.getShakeOffset(),
      entities: this.drawable,
      alarm: this.alarm.level,
      lighting: this.lighting.getOverlay(),
    })
  }

  /* ============================ movement ============================= */

  /** On foot. The only place in the game that moves the player's own legs. */
  private updateWalking(dt: number, locked: boolean): void {
    this.player.update(dt, locked ? STILL : this.input.getMove(), this.walkCollider)
  }

  /**
   * Driving. One car, a wheel, momentum.
   *
   * Every pedal and the wheel are HELD states, and that is the whole input model: W is the
   * throttle, S the brake, A and D the wheel. There is no per-press nudge and no snapping,
   * because the moment a steering key does something discrete the car stops being driven
   * and starts being stepped around — which is exactly what a road that bends through a
   * city and out into the woods is designed to expose.
   */
  private updateDriving(dt: number, locked: boolean): void {
    const road = this.director
    if (!road) return
    const cmd = this.driveCommand
    cmd.throttle = !locked && this.input.held('up')
    cmd.brake = !locked && this.input.held('down')
    cmd.steer = !locked ? (this.input.held('right') ? 1 : 0) - (this.input.held('left') ? 1 : 0) : 0

    road.update(dt, cmd, this.carCollider, this.reducedMotion ? REDUCED_SPEED_SCALE : 1)
    this.driveObjective(road)
  }

  private readonly walkCollider = (box: Rect): boolean => this.map.isBlocked(box)

  /**
   * One solidity for walkers and drivers: the road, the kerbs, the furniture, and the
   * cars you are driving into.
   *
   * Traffic is only part of this, and the part that is left out is the part that matters:
   * an oncoming car does NOT block you. Route 9 is a two-way street with no central
   * reservation, so your box and an oncoming car's box overlap whenever you drift across
   * the middle, and a solid overlap there is a car at rest inside your bonnet — bricked in,
   * with no way out, in the middle of the road. `DriveDirector.blocksPlayer` makes the cars
   * AHEAD of you and going your way solid, which is the half of the rule that cannot strand
   * anybody. The other half is that the fleet never arrives where you already are.
   */
  private readonly carCollider = (box: Rect): boolean =>
    this.map.isBlocked(box) || (this.director?.blocksPlayer(box) ?? false)

  /**
   * The road's own objective line. `syncBeat` only writes the objective when the beat
   * changes, so anything the road wants to say in the meantime is safe to write here —
   * and a drive with no instructions is a car parked outside a house with no door.
   */
  private driveObjective(road: DriveDirector): void {
    const text =
      road.heldFor > 0
        ? this.lastViolation === 'amber'
          ? 'That was amber. The crossing is holding you — wait it out'
          : 'You ran a red. The crossing is holding you — wait it out'
        : road.redAhead() >= 0
          ? 'Red ahead — lift off [W] and brake [S]'
          : road.nearlyHome
            ? 'Your drive is on the right — pull in, then [E]'
            : 'Drive home — hold [W] · steer [A] [D] · brake [S]'
    if (text !== this.objective) this.objective = text
  }

  /* ============================= vehicles ============================ */

  /**
   * A room with a `drive` def is driven, every single time it is entered. That rule is
   * load-bearing: it means a page reload in the middle of Route 9 cannot leave the
   * player standing in a traffic lane with no car, because there is no state that
   * road can be entered in except the driver's seat. The drive starts again from its
   * beginning, which is a small cost and a large absence of dead ends.
   */
  private setupDrive(def: RoomDef, spawn: string | null): void {
    this.director = null
    this.driving = false
    if (!def.drive) return
    const spawnName = spawn ?? def.entrySpawn
    const point = spawnPoint(def, spawnName)
    // Which way you set off is a property of the end of the road you are standing at, not
    // of the room: the same road is driven eastbound on the way home and westbound on the
    // way back to work, and a car pointed the wrong way down a two-way street is the one
    // thing that would make the drive unwinnable.
    this.director = new DriveDirector({
      def: def.drive,
      events: this.driveEvents,
      start: tileToWorldCentre(point.x, point.y),
      startDir: def.drive.destinations.find((end) => end.from === spawnName)?.dir ?? 'right',
      spawn: spawnName,
    })
    this.driving = true
  }

  private readonly driveEvents: DriveEvents = {
    onViolation: (state: SignalState) => {
      // Pressure, not failure. Nothing about the campaign can be lost to a red light:
      // the alarm lifts, the objective says what happened, and the road carries on.
      this.lastViolation = state
      this.alarm.trigger('warn')
    },
  }

  /**
   * Getting in and pulling out. The room change does all the physical work; what
   * getting in adds is the beat's narration as a subtitle, so the thought that belongs
   * to the drive is read WHILE driving instead of in a window over the top of it.
   */
  private startDrive(action: Extract<InteractAction, { kind: 'vehicle' }>): void {
    this.lastViolation = null
    this.travelTarget = this.nextBeatRoom()
    this.enterRoom(action.toRoom, action.spawn, true)
    // Every held key is dropped at the handover, or a W still pressed at the moment
    // you get in has you reversing into the kerb before you have found the pedals.
    this.input.releaseAll()
  }

  /**
   * Out of the car, onto your own pavement. The car stays where it stopped and the road
   * keeps living behind it, and the only verb left is the front door — which is the
   * entire point of getting out.
   */
  private getOut(action: Extract<InteractAction, { kind: 'getOut' }>): void {
    this.driving = false
    this.subtitle = null
    const point = spawnPoint(this.map.room, action.spawn)
    this.player.place(tileToWorldFeet(point.x, point.y), 'down')
    this.objective = 'Go inside'
    this.snapCamera()
    this.input.releaseAll()
    this.savePosition()
  }

  /** The room the NEXT beat lives in, which is where a drive is considered to have gone. */
  private nextBeatRoom(): RoomId | null {
    const node = getNode(storyGraph, useGameStore.getState().currentNodeId)
    const nextId = node && 'next' in node ? node.next : null
    return nextId ? stagingFor(nextId).roomId : null
  }

  /* ============================== body =============================== */

  /**
   * The body the player is in this frame: their feet, or the middle of their car.
   * Everything that asks "where is the player" — the camera, the prompt, the snapshot,
   * the save file — asks here, so there is exactly one answer per frame.
   */
  private syncBody(): void {
    const car = this.driving ? this.director?.car : undefined
    if (car) {
      this.body.x = car.pos.x
      this.body.y = car.pos.y
    } else {
      this.body.x = this.player.pos.x
      this.body.y = this.player.pos.y
    }
  }

  private bodyFacing(): Direction {
    const car = this.driving ? this.director?.car : undefined
    return car ? car.dir : this.player.facing
  }

  private bodyMoving(): boolean {
    const car = this.driving ? this.director?.car : undefined
    return car ? car.moving : this.player.moving
  }

  private bodyTile(): Vec2 {
    const car = this.driving ? this.director?.car : undefined
    if (!car) return this.player.tile
    return { x: Math.floor(car.pos.x / TILE), y: Math.floor(car.pos.y / TILE) }
  }

  /* ============================= camera ============================== */

  private followCamera(dt: number, worldW: number, worldH: number): void {
    this.syncBody()
    const car = this.driving ? this.director?.car : undefined
    if (car) {
      // Look where you are going. The lead eases in with speed, up to three tiles,
      // which is what makes 170 px/s feel like a journey instead of a sprite sliding
      // along a strip: you can see the light you are driving towards.
      const step = DIRECTION_STEP[car.dir]
      const lead = (Math.abs(car.speed) / CAR_MAX_SPEED) * CAMERA_LEAD_PX
      this.camTarget.x = this.body.x + step.x * lead
      this.camTarget.y = this.body.y + step.y * lead
    } else {
      this.camTarget.x = this.body.x
      this.camTarget.y = this.body.y
    }
    this.camera.follow(this.camTarget, dt, worldW, worldH)
  }

  private snapCamera(): void {
    const world = this.map.worldSize()
    this.followCamera(0, world.w, world.h)
    this.camera.snapTo(this.camTarget, world.w, world.h)
  }

  /* ============================ story ============================== */

  /**
   * Apply staging for whatever node the story engine is currently on, exactly once.
   * Auto-plays beats the player does not have to travel to.
   */
  private syncBeat(): void {
    const nodeId = useGameStore.getState().currentNodeId
    if (nodeId === this.appliedNode) return
    this.appliedNode = nodeId

    const node = getNode(storyGraph, nodeId)
    if (!node) {
      this.objective = 'Continue'
      this.awaitingTravel = false
      return
    }

    const staging = stagingFor(nodeId)
    this.objective = staging.objective
    // One owner for the hour of the day: the snapshot publishes `light`, so the field
    // and the renderer's wash are written together or not at all.
    this.setLight(staging.light ?? getRoom(this.room)?.meta.light ?? this.light)
    this.applyBeatAlarm(staging)

    // A new node clears a lingering FLAVOUR window (a prop's note, a machine the
    // player peeked at). It deliberately leaves a story window alone: a beat's own
    // choice or puzzle stays on screen and stays answerable until the player answers
    // it, which is the only way a beat can outlive a reload without vanishing.
    if (this.window && !isStoryWindow(this.window)) this.window = null
    this.dialogueOpen = false
    if (this.window) return

    // A travel beat is never relocated: it starts where the player already is and ends
    // where they walk to. Teleporting here would quietly delete the journey — the night
    // drive is staged in the lobby and its next beat lives in the bedroom, so the move
    // below would drop the player inside the house with no road, no signals and no car,
    // and a beat that IS a journey is the one beat a player must not be flown over.
    // Doorways and the beat's own trigger stay live instead, and
    // `completeTravelIfArrived` closes the beat when the player finally walks in.
    if (staging.mode === 'travel') {
      this.awaitingTravel = false
      return
    }

    // A beat may live in a different room than the last one — the night drive ends
    // in the bedroom. Moving here keeps rooms owned by the story rather than by
    // whichever doorway the player last walked through.
    if (staging.roomId !== this.room) {
      this.enterRoom(staging.roomId, null, true)
      this.setLight(staging.light ?? getRoom(staging.roomId)?.meta.light ?? this.light)
    }

    if (node.kind === 'resolution') {
      // An ending is read in the world, then the EndingScreen takes over. Reaching a
      // resolution silently would strand the player in a finished game with no verb
      // and no explanation, so a cutscene-staged ending plays its closing lines here:
      // advancing them calls `advance()` on a resolution node, which is exactly what
      // the store treats as "the campaign is over".
      this.awaitingTravel = false
      if (staging.mode === 'cutscene') {
        this.dialogueOpen = true
        return
      }
      return
    }

    if (staging.requires) {
      this.awaitingTravel = true
      return
    }

    this.awaitingTravel = false
    this.openBeatContent(nodeId, node.kind, staging)
  }

  /** What a beat shows when the player does not have to walk anywhere for it. */
  private openBeatContent(nodeId: string, kind: string, staging: NodeStaging): void {
    if (kind === 'choice' || kind === 'minigame' || staging.mode === 'window') {
      this.openWindowForNode(nodeId, staging)
      return
    }
    this.dialogueOpen = true
  }

  private openWindowForNode(nodeId: string, staging: NodeStaging): void {
    const node = getNode(storyGraph, nodeId)
    if (!node) return
    // Never stack a window on a window, and never reopen a beat's screen while the
    // player still has the previous one up: a beat that cannot be answered behind a
    // scrim it cannot close is a lockout, not a pause.
    if (this.window) return

    if (node.kind === 'minigame') {
      this.window = {
        id: `story-${nodeId}`,
        title: node.title ?? 'Terminal',
        anchor: this.windowAnchor(),
        closable: false,
        content: {
          kind: 'minigame',
          miniGame: node.miniGame,
          dataId: node.dataId,
          timerSeconds: node.timerSeconds,
        },
      }
      return
    }

    if (node.kind === 'choice') {
      const override = this.overrideForTarget(nodeId)
      if (override?.kind === 'window') {
        this.window = { ...overrideToWindow(override, this.windowAnchor()) }
        return
      }
      this.window = {
        id: `story-${nodeId}`,
        title: node.title ?? 'Decision',
        anchor: this.windowAnchor(),
        closable: false,
        content: { kind: 'choice', nodeId },
      }
      return
    }

    // Anything else in window mode shows its text as a terminal readout. The node id
    // rides along so closing this window is what resolves the beat (see continueStory).
    const lines = textOf(node)
    this.window = {
      id: `story-${nodeId}`,
      title: node.title ?? 'System',
      anchor: this.windowAnchor(),
      closable: staging.mode === 'window',
      content: { kind: 'terminal', lines, nodeId },
    }
  }

  /** The override, if this beat redefines the physical thing the story sits on. */
  private overrideForTarget(nodeId: string): Extract<InteractAction, { kind: 'window' }> | null {
    const staging = stagingFor(nodeId)
    if (!staging.overrides) return null
    for (const action of Object.values(staging.overrides)) {
      if (action.kind === 'window') return action
    }
    return null
  }

  private applyBeatAlarm(staging: NodeStaging): void {
    if (staging.alarm === 'critical') this.alarm.trigger('critical')
    else if (staging.alarm === 'warn') this.alarm.trigger('warn')
    else this.alarm.clear()
  }

  /**
   * Alarm is atmosphere, not a timer. If a beat says `warn` and nothing else
   * happens, the alarm should not stay lit forever — but it must outlast the
   * puzzle, so we re-arm it while the beat is still current.
   */
  private checkAlarmDecay(): void {
    const nodeId = useGameStore.getState().currentNodeId
    const staging = stagingFor(nodeId)
    if (!staging.alarm || this.alarm.level !== 'none') return
    this.applyBeatAlarm(staging)
  }

  /* ========================= interaction ========================= */

  /** The thing the player is standing on and facing, gated by the beat. */
  private currentPrompt(): Prompt | null {
    if (this.uiOpen()) return null
    const interactable = this.targetableInteractable()
    if (!interactable) return null
    // The same doorway asks a different question depending on whether you are holding
    // a steering wheel, and the prompt has to say which of the two this press does.
    const label =
      this.driving && interactable.labelDriving
        ? interactable.labelDriving
        : interactable.label
    return { interactableId: interactable.id, label }
  }

  private targetableInteractable(): InteractableDef | null {
    // FIRST sync, then ask. `body` is a reused projection of whoever the player
    // currently is, and anything that reaches an interactable has to be measured from
    // where that body is NOW. Every question this world answers about the player used to
    // read the projection, and the projection was only refreshed when a snapshot
    // happened to be published — so on a slow frame, or from any caller that did not
    // publish first, a verb press was judged from the player's previous position and
    // simply did nothing.
    this.syncBody()
    const state = useGameStore.getState()
    return this.map.interactableNear(this.body, this.bodyFacing(), (item) => {
      if (item.once && state.usedInteractables.includes(item.id)) return false
      if (!this.actionSuitsBody(this.actionFor(item))) return false
      return this.gatePasses(item)
    })
  }

  /**
   * What a press on this would actually do, once the current beat has had its say.
   * Everything that depends on what an interactable DOES — whether it is offered, and
   * what happens when it is used — reads it from here, so a beat that redefines a prop
   * cannot end up offering one thing and performing another.
   */
  private actionFor(item: InteractableDef): InteractAction {
    const staging = stagingFor(useGameStore.getState().currentNodeId)
    return staging.overrides?.[item.id] ?? item.action
  }

  /**
   * A driver does not get door verbs and a pedestrian does not get car verbs. Without
   * this, the front door of the house you are driving past becomes a verb you can
   * accidentally take at 170 pixels a second, and the car you just got out of becomes
   * a way to park yourself inside your own hallway.
   */
  private actionSuitsBody(action: InteractAction): boolean {
    if (action.kind === 'vehicle') return !this.driving
    if (action.kind === 'getOut') return this.driving
    return true
  }

  private gatePasses(item: InteractableDef): boolean {
    const gate = item.gate
    if (!gate || gate.type === 'always') return true
    const flags = useGameStore.getState().flags as Record<string, unknown>
    if (gate.type === 'flag') {
      const value = flags[gate.key]
      return gate.equals === undefined ? Boolean(value) : value === gate.equals
    }
    if (gate.type === 'notFlag') return !Boolean(flags[gate.key])
    return true
  }

  private tryInteract(): void {
    // One screen at a time. The update loop already refuses to call this while an
    // overlay owns the frame; this keeps the game honest when anything else (a
    // touch handler, a dev handle, a future keybind) calls it directly.
    if (this.window) return
    const interactable = this.targetableInteractable()
    if (!interactable) return

    const action = this.actionFor(interactable)

    if (interactable.once) useGameStore.getState().markInteractableUsed(interactable.id)

    switch (action.kind) {
      case 'dialogue': {
        // The interactable names the scene it starts. If that is not the node we are
        // already on (the bed starting `ep1-sleep`), enter it, or the dialogue box
        // would read the lines off the wrong node.
        const store = useGameStore.getState()
        if (action.nodeId && action.nodeId !== store.currentNodeId) {
          store.enterNode(action.nodeId)
          this.appliedNode = ''
          break
        }
        // Already ON that node. Re-opening the box would replay a scene the player has
        // read — and with the verb key that is a loop, because the press that closes a
        // cutscene can land on the same tile's trigger and open it again. So a repeat
        // use reads as an idle line and moves the beat on.
        if (action.nodeId && this.readNodes.has(action.nodeId)) {
          store.advance()
          this.appliedNode = ''
          this.publish()
          break
        }
        this.dialogueOpen = true
        this.awaitingTravel = false
        break
      }
      case 'window':
        this.window = {
          id: action.windowId,
          title: action.title,
          anchor: this.map.interactionAnchor(interactable),
          closable: true,
          content: action.content,
        }
        break
      case 'inspect':
        // Flavour text rides the terminal window: consistent chrome, and it
        // teaches the same "read the machine" habit the puzzles use.
        this.window = {
          id: `inspect-${interactable.id}`,
          title: interactable.label,
          anchor: this.map.interactionAnchor(interactable),
          closable: true,
          content: { kind: 'terminal', lines: [action.text] },
        }
        break
      case 'exit':
        this.enterRoom(action.toRoom, action.spawn, true)
        break
      case 'vehicle':
        this.startDrive(action)
        break
      case 'getOut':
        this.getOut(action)
        break
    }
    this.publish()
  }

  private checkExit(): void {
    // Never let a doorway yank the player out of a live scene. And never while
    // driving: a door verb belongs to a person, and a car that trips a doorway would
    // be teleporting through the building at speed.
    if (this.uiOpen() || this.awaitingTravel || this.driving) return
    const exit = exitAt(this.map.room, this.player.tile)
    if (!exit) return
    this.enterRoom(exit.toRoom, exit.spawn, true)
  }

  private enterRoom(target: RoomId, spawn: string | null, persist: boolean): void {
    const def = getRoom(target)
    if (!def) {
      // A doorway to a room nobody has built. Refuse instead of black-screening.
      this.objective = 'That door is still locked'
      return
    }

    this.room = target
    this.map = new Tilemap(def)
    this.npcs = def.entities.map((spawnDef) => new Npc(spawnDef))
    this.setupDrive(def, spawn)
    this.rebuildDrawable()

    const point = spawnPoint(def, spawn ?? def.entrySpawn)
    this.player.place(tileToWorldFeet(point.x, point.y), this.player.facing)

    this.snapCamera()
    if (this.renderer) this.renderer.bakeFloorLayer(this.map)
    this.setLight(def.meta.light)

    // A drive's narration rides along with the room it belongs in, and nowhere else:
    // walking back onto a road re-reads it, and leaving the road clears it.
    this.subtitle = this.driving
      ? (textOf(getNode(storyGraph, useGameStore.getState().currentNodeId))[0] ?? null)
      : null

    if (persist) {
      const store = useGameStore.getState()
      store.setWorldState({ roomId: target })
      store.markRoomVisited(target)
      this.savePosition()
    }

    this.completeTravelIfArrived(target)
    this.publish()
  }

  /**
   * Arriving is what ends a drive.
   *
   * Not a timer, not a button, not a cutscene: the beat that said "go home" is
   * finished the moment the player walks through the door of the room the next beat
   * lives in, so the last metre of the journey is theirs. Only a live drive arms this,
   * so an ordinary doorway can never accidentally resolve a beat.
   */
  private completeTravelIfArrived(target: RoomId): void {
    if (this.travelTarget !== target) return
    this.travelTarget = null
    useGameStore.getState().advance()
    this.appliedNode = ''
  }

  /* ============================ plumbing ============================= */

  /**
   * Set the hour of the day in one place: the wash the renderer draws AND the
   * `light` field the snapshot publishes. They used to be written separately, which
   * left React reporting the room's default hour while the world was already drawn
   * in the beat's — so every automated check saw one preset for the whole campaign
   * and nothing in the frame looked wrong.
   */
  private setLight(preset: LightPreset): void {
    if (this.light === preset) return
    this.light = preset
    this.lighting.setPreset(preset)
  }

  private uiOpen(): boolean {
    return this.dialogueOpen || this.window !== null
  }

  /** World-pixel point a window should be anchored above. */
  private windowAnchor(): Vec2 {
    return { x: this.player.pos.x, y: this.player.pos.y - TILE }
  }

  /**
   * Size the pooled draw list for the busiest frame this room can produce: the person,
   * the NPCs, and — on a drivable road — the car plus every lamp post and traffic car.
   * Slots that a given frame does not use are left with an empty sprite key, which the
   * renderer skips, so the list is allocated once per room instead of once per frame.
   */
  private rebuildDrawable(): void {
    const road = this.director
    const count = 1 + this.npcs.length + (road ? 1 + road.sprites.length : 0)
    this.drawable = new Array<DrawableEntity>(count)
    for (let i = 0; i < count; i++) {
      this.drawable[i] = { sprite: '', x: 0, y: 0, sort: 1 }
    }
  }

  private refreshDrawables(): void {
    const body = this.drawable[0]
    if (body) {
      // While driving, the person is not on screen at all: the car IS the body. An
      // empty key is how the pool says "nothing here", and the renderer honours it.
      if (this.driving) {
        body.sprite = ''
      } else {
        body.sprite = this.player.spriteKey
        body.x = this.player.pos.x
        body.y = this.player.pos.y
        body.sort = 1
      }
    }

    let i = 1
    for (let n = 0; n < this.npcs.length; n++) {
      const item = this.drawable[i + n]
      const npc = this.npcs[n]
      if (!item || !npc) continue
      item.sprite = npc.spriteKey
      item.x = npc.pos.x
      item.y = npc.pos.y
      item.sort = 1
    }
    i += this.npcs.length

    const road = this.director
    if (!road) return

    // The car is always drawn on a road: driven when you are in it, parked beside you
    // on the pavement when you are not, because a vanished car is a continuity error
    // you can walk around.
    const car = this.drawable[i++]
    if (car) {
      car.sprite = road.car.spriteKey
      car.x = road.car.pos.x
      car.y = road.car.pos.y + CAR_HALF
      car.sort = 4
    }
    for (let s = 0; s < road.sprites.length; s++) {
      const item = this.drawable[i + s]
      const src = road.sprites[s]
      if (!item || !src) continue
      item.sprite = src.sprite
      item.x = src.x
      item.y = src.y
      item.sort = src.sort ?? 1
    }
  }

  private lastSavedTile = ''

  private maybeSavePosition(): void {
    const tile = this.bodyTile()
    const key = `${this.room}:${tile.x},${tile.y}`
    if (key === this.lastSavedTile) return
    this.lastSavedTile = key
    this.savePosition()
  }

  private savePosition(): void {
    // The body, not the person: mid-drive the body is a car, and a save that restored
    // a pedestrian into the driver's seat would be the same bug twice over.
    this.syncBody()
    useGameStore.getState().setWorldState({
      playerX: Math.round(this.body.x),
      playerY: Math.round(this.body.y),
      facing: this.bodyFacing(),
      roomId: this.room,
    })
    useGameStore.getState().save()
  }

  /* ============================ snapshot ============================= */

  private buildSnapshot(): WorldSnapshot {
    this.syncBody()
    const tile = this.bodyTile()
    // Camera.getViewOrigin() hands back a REUSED vector. The snapshot is handed to
    // React and compared by reference, so it must own a copy or every mutation
    // would silently rewrite a snapshot React already rendered.
    const origin = this.camera.getViewOrigin()
    return {
      ready: this.mounted,
      roomId: this.room,
      playerWorld: { x: this.body.x, y: this.body.y },
      playerTile: tile,
      facing: this.bodyFacing(),
      moving: this.bodyMoving(),
      alarm: this.alarm.level,
      light: this.light,
      objective: this.objective,
      driving: this.driving,
      subtitle: this.subtitle,
      prompt: this.currentPrompt(),
      window: this.window,
      dialogue: this.dialogueOpen ? { nodeId: useGameStore.getState().currentNodeId } : null,
      uiOpen: this.uiOpen(),
      zoom: this.camera.getZoom(),
      viewOrigin: { x: origin.x, y: origin.y },
    }
  }

  /**
   * Only notify when something React renders actually changed. The object is
   * replaced on change so `useSyncExternalStore` sees a new reference, and reused
   * otherwise so a steady scene does not re-render sixty times a second.
   */
  private publish(): void {
    const next = this.buildSnapshot()
    if (this.equivalent(this.snapshot, next)) return
    this.snapshot = next
    for (const listener of this.listeners) listener()
  }

  private equivalent(a: WorldSnapshot, b: WorldSnapshot): boolean {
    return (
      a.ready === b.ready &&
      a.roomId === b.roomId &&
      a.facing === b.facing &&
      a.moving === b.moving &&
      a.alarm === b.alarm &&
      a.light === b.light &&
      a.objective === b.objective &&
      a.driving === b.driving &&
      a.subtitle === b.subtitle &&
      a.uiOpen === b.uiOpen &&
      a.zoom === b.zoom &&
      sameVec(a.viewOrigin, b.viewOrigin) &&
      sameVec(a.playerWorld, b.playerWorld) &&
      sameVec(a.playerTile, b.playerTile) &&
      samePrompt(a.prompt, b.prompt) &&
      sameWindow(a.window, b.window) &&
      sameDialogue(a.dialogue, b.dialogue)
    )
  }
}

/* -------------------------------------------------------------------------- */
/* snapshot comparison helpers                                                */
/* -------------------------------------------------------------------------- */

function sameVec(a: Vec2, b: Vec2): boolean {
  return a.x === b.x && a.y === b.y
}

function samePrompt(a: Prompt | null, b: Prompt | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return a.interactableId === b.interactableId && a.label === b.label
}

function sameWindow(a: ActiveWindow | null, b: ActiveWindow | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  // Content is part of the identity: the hub terminal is ONE window id reused by
  // six episodes, and its screen changes every time. Compare only the fields that
  // change — a fresh `lines` array per open must not count as a change, or every
  // publish would remount the mini-game that is mid-puzzle.
  return (
    a.id === b.id &&
    a.title === b.title &&
    a.closable === b.closable &&
    sameVec(a.anchor, b.anchor) &&
    sameContent(a.content, b.content)
  )
}

function sameContent(a: WindowContent, b: WindowContent): boolean {
  if (a.kind !== b.kind) return false
  switch (a.kind) {
    case 'minigame':
      return b.kind === 'minigame' && a.miniGame === b.miniGame && a.dataId === b.dataId
    case 'choice':
      return b.kind === 'choice' && a.nodeId === b.nodeId
    case 'terminal':
      return b.kind === 'terminal' && a.nodeId === b.nodeId
  }
}

function sameDialogue(a: { nodeId: string } | null, b: { nodeId: string } | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return a.nodeId === b.nodeId
}

/** A `window` interaction override becomes an actual open window. */
function overrideToWindow(
  action: Extract<InteractAction, { kind: 'window' }>,
  anchor: Vec2,
): ActiveWindow {
  return {
    id: action.windowId,
    title: action.title,
    anchor,
    // Always closable. A story beat may open a screen through a prop, and if that
    // screen ever stops being the live beat's own task the player must still be able
    // to shut it — an un-closeable window with nothing left to do inside it is a lock.
    closable: true,
    content: action.content,
  }
}

/**
 * True when a window IS a story beat — a puzzle, a decision, or a beat's own
 * readout — rather than flavour text about a prop. Story windows survive a beat
 * change until the player answers them; flavour windows do not.
 */
function isStoryWindow(win: ActiveWindow): boolean {
  const c = win.content
  if (c.kind === 'minigame') return true
  if (c.kind === 'choice' || c.kind === 'terminal') return Boolean(c.nodeId)
  return false
}

/** Flatten a node's prose into terminal lines for the readout window. */
function textOf(node: ReturnType<typeof getNode>): string[] {
  if (!node) return []
  const store = useGameStore.getState()
  const tier = store.audienceTier
  const resolve = (value: unknown): string => {
    if (typeof value === 'string') return value
    if (value && typeof value === 'object') {
      const record = value as Record<string, string | undefined>
      return record[tier] ?? record.default ?? ''
    }
    return ''
  }
  switch (node.kind) {
    case 'narration':
    case 'cliffhanger':
      return [resolve(node.text)]
    case 'alert':
      return [resolve(node.banner)]
    case 'dialogue':
      return node.lines.map((line) => resolve(line.text))
    case 'choice':
      return [resolve(node.prompt)]
    default:
      return []
  }
}
