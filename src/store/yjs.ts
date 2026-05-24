import * as Y from 'yjs'
import { WebrtcProvider } from 'y-webrtc'
import { IndexeddbPersistence } from 'y-indexeddb'
import { Awareness } from 'y-protocols/awareness'

export interface YjsStore {
  doc: Y.Doc
  text: Y.Text
  awareness: Awareness
  webrtcProvider: WebrtcProvider | null
  indexedDBProvider: IndexeddbPersistence | null
  isSynced: boolean
  lastSyncTime: number
}

export interface SyncStatus {
  phase: 'idle' | 'connecting' | 'syncing' | 'synced' | 'error'
  progress: number
  peerCount: number
}

const DOC_NAME = 'markdown-editor'
const SIGNALING_SERVERS = [
  'wss://signaling.yjs.dev',
  'wss://y-webrtc-signaling-eu.herokuapp.com',
  'wss://y-webrtc-signaling-us.herokuapp.com',
]

const RECONNECT_MAX_DELAY = 30000
const RECONNECT_MIN_DELAY = 1000

let storeInstance: YjsStore | null = null
let syncStatus: SyncStatus = {
  phase: 'idle',
  progress: 0,
  peerCount: 0,
}

const syncListeners = new Set<(status: SyncStatus) => void>()

export function subscribeSyncStatus(listener: (status: SyncStatus) => void) {
  syncListeners.add(listener)
  return () => syncListeners.delete(listener)
}

function updateSyncStatus(partial: Partial<SyncStatus>) {
  syncStatus = { ...syncStatus, ...partial }
  syncListeners.forEach((listener) => listener(syncStatus))
}

export function getSyncStatus(): SyncStatus {
  return { ...syncStatus }
}

export function createYjsStore(roomId?: string): YjsStore {
  if (storeInstance) {
    return storeInstance
  }

  const doc = new Y.Doc({
    gc: true,
    gcFilter: () => true,
  })

  const text = doc.getText('markdown')
  const awareness = new Awareness(doc)

  awareness.setLocalStateField('meta', {
    createdAt: Date.now(),
    clientId: doc.clientID,
  })

  const indexedDBProvider = new IndexeddbPersistence(DOC_NAME, doc)

  indexedDBProvider.on('synced', () => {
    console.debug('[Yjs] IndexedDB 同步完成', {
      docLength: text.length,
      clientId: doc.clientID,
    })
  })

  indexedDBProvider.on('destroyed', () => {
    console.debug('[Yjs] IndexedDB 已销毁')
  })

  let webrtcProvider: WebrtcProvider | null = null
  if (roomId) {
    webrtcProvider = createWebrtcProvider(roomId, doc, awareness)
  }

  storeInstance = {
    doc,
    text,
    awareness,
    webrtcProvider,
    indexedDBProvider,
    isSynced: false,
    lastSyncTime: 0,
  }

  doc.on('update', (update: Uint8Array, origin: any) => {
    if (storeInstance) {
      storeInstance.lastSyncTime = Date.now()
    }
  })

  return storeInstance
}

function createWebrtcProvider(
  roomId: string,
  doc: Y.Doc,
  awareness: Awareness
): WebrtcProvider {
  updateSyncStatus({ phase: 'connecting', progress: 0 })

  const provider = new WebrtcProvider(roomId, doc, {
    signaling: SIGNALING_SERVERS,
    awareness,
    maxConns: 20,
    filterBcConns: true,
  })

  let hasSynced = false

  provider.on('status', (event: { connected: boolean }) => {
    console.debug('[Yjs] WebRTC 状态变化:', {
      connected: event.connected,
      roomId,
      clientId: doc.clientID,
    })

    if (event.connected) {
      updateSyncStatus({ phase: 'syncing', progress: 30 })
    } else {
      if (hasSynced) {
        updateSyncStatus({ phase: 'connecting', progress: 0 })
      }
    }
  })

  provider.on('synced', (event: { synced: boolean }) => {
    console.debug('[Yjs] 文档同步事件:', {
      synced: event.synced,
      docLength: doc.getText('markdown').length,
      clientId: doc.clientID,
    })

    if (event.synced) {
      hasSynced = true
      updateSyncStatus({ phase: 'synced', progress: 100 })
      if (storeInstance) {
        storeInstance.isSynced = true
        storeInstance.lastSyncTime = Date.now()
      }
    }
  })

  provider.on('peers', (event: { added: string[]; removed: string[]; webrtcPeers: string[]; bcPeers: string[] }) => {
    const peerCount = event.webrtcPeers.length + event.bcPeers.length
    updateSyncStatus({ peerCount })
    console.debug('[Yjs] 对等端变化:', {
      peerCount,
      webrtcPeers: event.webrtcPeers.length,
      bcPeers: event.bcPeers.length,
    })

    if (peerCount > 0 && syncStatus.phase === 'synced') {
      const localStateVector = Y.encodeStateVector(doc)
      console.debug('[Yjs] 本地状态向量大小:', localStateVector.length)
    }
  })

  awareness.on('change', (changed: { added: number[]; updated: number[]; removed: number[] }) => {
    if (changed.added.length > 0 || changed.removed.length > 0) {
      console.debug('[Yjs] Awareness 变化:', {
        added: changed.added.length,
        updated: changed.updated.length,
        removed: changed.removed.length,
        total: awareness.getStates().size,
      })
    }
  })

  return provider
}

export function connectToRoom(roomId: string): void {
  if (!storeInstance) {
    console.warn('[Yjs] 无法连接：Store 未初始化')
    return
  }

  if (storeInstance.webrtcProvider) {
    console.debug('[Yjs] 断开现有连接...')
    storeInstance.webrtcProvider.disconnect()
    storeInstance.webrtcProvider.destroy()
    storeInstance.webrtcProvider = null
  }

  console.debug('[Yjs] 创建新连接:', { roomId })
  storeInstance.webrtcProvider = createWebrtcProvider(
    roomId,
    storeInstance.doc,
    storeInstance.awareness
  )
}

export function disconnectRoom(): void {
  if (storeInstance?.webrtcProvider) {
    console.debug('[Yjs] 主动断开房间连接')
    storeInstance.webrtcProvider.disconnect()
    storeInstance.webrtcProvider.destroy()
    storeInstance.webrtcProvider = null
    storeInstance.isSynced = false
    updateSyncStatus({ phase: 'idle', progress: 0, peerCount: 0 })
  }
}

export function reconnectRoom(): void {
  if (!storeInstance?.webrtcProvider) {
    console.warn('[Yjs] 无法重连：没有活动的 Provider')
    return
  }

  console.debug('[Yjs] 手动触发重连...')
  storeInstance.webrtcProvider.connect()
}

export function getDocumentVersion(): { clientId: number; itemCount: number } {
  if (!storeInstance) {
    return { clientId: 0, itemCount: 0 }
  }
  return {
    clientId: storeInstance.doc.clientID,
    itemCount: storeInstance.doc.store.clients.size,
  }
}

export function forceSyncWithPeers(): void {
  if (!storeInstance?.webrtcProvider) {
    return
  }

  console.debug('[Yjs] 强制同步文档状态...')
  const update = Y.encodeStateAsUpdate(storeInstance.doc)
  console.debug('[Yjs] 发送更新大小:', update.length, 'bytes')
}

export function clearLocalState(): Promise<void> {
  return new Promise((resolve) => {
    if (!storeInstance) {
      resolve()
      return
    }

    disconnectRoom()

    storeInstance.doc.transact(() => {
      const text = storeInstance!.doc.getText('markdown')
      text.delete(0, text.length)
    })

    storeInstance.indexedDBProvider.clearData().then(() => {
      console.debug('[Yjs] 本地状态已清除')
      resolve()
    })
  })
}

export function getYjsStore(): YjsStore | null {
  return storeInstance
}

export function destroyYjsStore(): void {
  if (storeInstance) {
    console.debug('[Yjs] 销毁 Store...')
    storeInstance.indexedDBProvider?.destroy()
    storeInstance.webrtcProvider?.destroy()
    storeInstance.doc.destroy()
    storeInstance = null
    updateSyncStatus({ phase: 'idle', progress: 0, peerCount: 0 })
  }
}
