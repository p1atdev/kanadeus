import type { Reply } from '../kit/src/types.js'
import type { Project } from './project-types.js'

export interface Preview {
  ticket: string
  key: string
  caption: string
  at: number
  kind?: 'rough' | 'detail' | 'painting' | 'retouch'
}
export interface Progress {
  state: 'waiting' | 'working' | 'paused' | 'ready' | 'error'
  message: string
  phase?: string
  recent?: string[]
  at?: number
  elapsed?: number
  previews?: Preview[]
}
export interface LibraryItem {
  broken?: boolean
  id: string
  version: number
  title?: string
  ticket?: string | null
  thumb?: string
  stage?: string
  updated?: number
  takes?: number
  notes?: number
  elapsed?: number
  previews?: Preview[]
  progress?: Progress
}

export interface Delivery {
  reply: Reply | null
  files: { name: string; data: string }[]
}
export interface LibraryResponses {
  open: { job: Project; record: LibraryItem }
  list: LibraryItem[]
  save: LibraryItem
  rename: LibraryItem
  cancel: LibraryItem
  status: Progress
  request: {
    record: LibraryItem
    folder: string
    request: string
    outdated?: boolean
    differences?: string[]
  }
  result: Delivery
  preview: { data: string }
}
