// Shapes sent over /api/... Shared by the client (src/lib/api.ts), the mock handlers (src/mocks/) and, later, the real backend.
import type { Decisions, LogAction } from "@/module-template/useDecisions";

/** Month-end close: the decisions made on blockers plus the audit log (newest first). Timestamps are ISO strings on the wire. */
export interface CloseLogEntryDto { at: string; id: string; action: LogAction; reason?: number; meta: { before: number; after: number } }
export interface CloseStateDto { decisions: Decisions; log: CloseLogEntryDto[] }
export interface CloseDecisionRequest { id: string; action: LogAction; reason?: number; meta: { before: number; after: number } }
