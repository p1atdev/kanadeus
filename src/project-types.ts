import type { Brief, Commission } from '../kit/src/types.js'

export interface Layer {
  name: string
  png: string
  x: number
  y: number
  w: number
  h: number
}

export interface Asset {
  id: string
  kind: 'original' | 'drawing' | 'rig' | 'angles'
  name: string
  data: string
  width?: number
  height?: number
  ext?: 'jpg' | 'png'
  layers?: Layer[]
  turn?: number
  hash?: string
}

export interface Pin {
  asset: string
  x?: number
  y?: number
  zoom: number
  cx: number
  cy: number
  seconds: number
  neutral: boolean
  mode: string
  paired?: boolean
  physics?: boolean
  viewHeight?: number
  preview?: string
}

export interface Note extends Pin {
  number: number
  text: string
  pending?: boolean
  takeCount?: number
}

export interface Decision {
  asset: string
  hash: string
  reference: string
  turn: number
  outcome: 'approve' | 'revise'
}

export interface Project {
  format: 'kanadeus-1'
  source: Asset | null
  takes: Asset[]
  notes: Note[]
  view: string
  page: 'commission' | 'review'
  draft: string
  pin: Pin | null
  decision: Decision[]
  order: Commission | null
  fields: Brief
  angles?: string
  sheet?: Asset
  accepted?: string
  lastNote?: number
  directionDraft?: string
}
