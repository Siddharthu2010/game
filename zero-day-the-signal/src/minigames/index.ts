import type { ComponentType } from 'react'
import type { MiniGameId, MiniGameProps } from '../types'
import AITaskSort from './AITaskSort'
import BotWall from './BotWall'
import CookieTriage from './CookieTriage'
import DisinformationDesk from './DisinformationDesk'
import GauntletFinale from './GauntletFinale'
import OsintBoard from './OsintBoard'
import PasswordForge from './PasswordForge'
import PhotoRedaction from './PhotoRedaction'
import RecoveryChecklist from './RecoveryChecklist'
import ScammerChat from './ScammerChat'
import UrlXRay from './UrlXRay'

/**
 * Maps every MiniGameId to its React component. MiniGameHost looks up the
 * component here and renders it with the node's data + effects.
 *
 * Typed loosely as `MiniGameProps<any>` so each component can specialize its own
 * `data` shape without the registry needing to know it.
 */
export const MINIGAME_REGISTRY: Record<MiniGameId, ComponentType<MiniGameProps<any>>> = {
  'password-forge': PasswordForge,
  'url-xray': UrlXRay,
  'recovery-checklist': RecoveryChecklist,
  'disinformation-desk': DisinformationDesk,
  'ai-task-sort': AITaskSort,
  'bot-wall': BotWall,
  'scammer-chat': ScammerChat,
  'photo-redaction': PhotoRedaction,
  'cookie-triage': CookieTriage,
  'osint-board': OsintBoard,
  'gauntlet-finale': GauntletFinale,
}
