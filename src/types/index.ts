export interface UserState {
  id: string
  name: string
  color: string
}

export interface AwarenessUser extends UserState {
  lastActive?: number
  cursor?: {
    anchor: number
    head: number
  }
}

export interface Position {
  line: number
  column: number
}

export interface CachedImage {
  url: string
  blobUrl?: string
  size: number
  cachedAt: number
  etag?: string
}

export interface RoomInfo {
  id: string
  name: string
  createdAt: number
  userCount: number
}

export interface DocumentMeta {
  title: string
  createdAt: number
  updatedAt: number
  lastEditedBy?: string
}

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'offline'

export interface MarkdownEditorState {
  content: string
  isLoading: boolean
  isOnline: boolean
  connectionStatus: ConnectionStatus
  peers: AwarenessUser[]
  roomId: string | null
}
