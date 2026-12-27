import type { frames } from './base-commission.js'
import type { roles } from './studio.js'

export type Role = keyof typeof roles
export interface FaceVote {
  sheet: string
  reader: string
  guesses: string[]
  observation: string
}
export interface FaceProof {
  rig: string
  sheet: string
  key: string[]
  votes: FaceVote[]
}
export interface RetouchProof {
  reference: string
  before: string
  after: string
  registration: Rectangle
  crops: { label: string; box: Rectangle; changed: number }[]
}
export interface Reply<Proof = FaceProof | RetouchProof> {
  job: string
  role: Role
  turn: number
  outcome: 'approve' | 'revise' | 'ready'
  evidence: string[]
  notes: string
  returnTo?: Role
  proof?: Proof
}

export interface Brief {
  artwork: 'redraw' | 'cutout'
  frame: keyof typeof frames
  chibi: boolean
  minutes: number
  parts: number
  direction: string
  workflow: 'one-shot' | 'studio' | 'skills'
}

export interface Commission extends Brief {
  job?: string
  history?: Reply[]
  role?: Role
  retouch?: boolean
  specialists?: boolean
  facial?: boolean
}

export type Pose = Record<string, number>
export type Scene = (seconds: number) => Pose
export type Rectangle = [number, number, number, number]
