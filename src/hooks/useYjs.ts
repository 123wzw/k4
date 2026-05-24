import { useState, useEffect, useCallback, useRef } from 'react'
import * as Y from 'yjs'
import { createYjsStore, connectToRoom, disconnectRoom, getYjsStore, subscribeSyncStatus, SyncStatus, getDocumentVersion } from '@/store/yjs'
import { AwarenessUser, ConnectionStatus } from '@/types'
import { v4 as uuidv4 } from 'uuid'

const USER_COLORS = [
  '#f87171', '#fb923c', '#fbbf24', '#a3e635', 
  '#34d399', '#22d3ee', '#60a5fa', '#a78bfa'
]

const AWARENESS_TIMEOUT = 30000

export function useYjs() {
  const [content, setContent] = useState('')
  const [peers, setPeers] = useState<AwarenessUser[]>([])
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected')
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [roomId, setRoomId] = useState<string | null>(null)
  const [isInitialized, setIsInitialized] = useState(false)
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null)
  
  const userIdRef = useRef<string>(uuidv4())
  const userNameRef = useRef<string>(`User_${Math.floor(Math.random() * 1000)}`)
  const userColorRef = useRef<string>(USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)])
  const awarenessTimeoutRef = useRef<Map<number, NodeJS.Timeout>>(new Map())

  const updateContent = useCallback((str: string) => {
    const store = getYjsStore()
    if (!store) return
    
    store.doc.transact(() => {
      store.text.delete(0, store.text.length)
      store.text.insert(0, str)
    })
  }, [])

  const insertText = useCallback((position: number, text: string) => {
    const store = getYjsStore()
    if (!store) return
    store.text.insert(position, text)
  }, [])

  const deleteText = useCallback((position: number, length: number) => {
    const store = getYjsStore()
    if (!store) return
    store.text.delete(position, length)
  }, [])

  const joinRoom = useCallback((newRoomId: string) => {
    connectToRoom(newRoomId)
    setRoomId(newRoomId)
    setConnectionStatus('connecting')
  }, [])

  const leaveRoom = useCallback(() => {
    disconnectRoom()
    setRoomId(null)
    setConnectionStatus('disconnected')
    setPeers([])
    awarenessTimeoutRef.current.forEach((timeout) => clearTimeout(timeout))
    awarenessTimeoutRef.current.clear()
  }, [])

  const setUserName = useCallback((name: string) => {
    userNameRef.current = name
    const store = getYjsStore()
    if (store) {
      store.awareness.setLocalStateField('user', {
        id: userIdRef.current,
        name: userNameRef.current,
        color: userColorRef.current,
        lastActive: Date.now(),
      })
    }
  }, [])

  const updateAwareness = useCallback(() => {
    const store = getYjsStore()
    if (!store) return
    
    store.awareness.setLocalStateField('user', {
      id: userIdRef.current,
      name: userNameRef.current,
      color: userColorRef.current,
      lastActive: Date.now(),
    })
  }, [])

  useEffect(() => {
    const store = createYjsStore()
    
    const handleOnline = () => {
      setIsOnline(true)
      updateAwareness()
    }
    
    const handleOffline = () => {
      setIsOnline(false)
      if (roomId) {
        setConnectionStatus('offline')
      }
    }
    
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    const handleYTextEvent = (event: Y.YTextEvent, transaction: Y.Transaction) => {
      const newContent = store.text.toString()
      setContent(newContent)
      
      console.debug('[Yjs] 文本更新:', {
        length: newContent.length,
        origin: transaction.origin,
        local: transaction.local,
      })
    }

    store.text.observe(handleYTextEvent)

    store.indexedDBProvider?.whenSynced.then(() => {
      setContent(store.text.toString())
      setIsInitialized(true)
      updateAwareness()
      
      const version = getDocumentVersion()
      console.debug('[Yjs] 本地文档加载完成:', {
        length: store.text.length,
        clientId: version.clientId,
        itemCount: version.itemCount,
      })
    })

    const handleAwarenessChange = (
      changes: { added: number[]; updated: number[]; removed: number[] },
      _transaction: Y.Transaction
    ) => {
      const store = getYjsStore()
      if (!store) return

      const awareness = store.awareness
      const states = awareness.getStates()

      changes.added.forEach((clientId) => {
        const timeout = awarenessTimeoutRef.current.get(clientId)
        if (timeout) {
          clearTimeout(timeout)
        }
      })

      changes.removed.forEach((clientId) => {
        const timeout = awarenessTimeoutRef.current.get(clientId)
        if (timeout) {
          clearTimeout(timeout)
          awarenessTimeoutRef.current.delete(clientId)
        }
      })

      const activePeers: AwarenessUser[] = []
      
      states.forEach((state, clientId) => {
        if (!state.user) return

        const user = state.user as AwarenessUser
        
        if (state.user.lastActive) {
          const age = Date.now() - state.user.lastActive
          if (age > AWARENESS_TIMEOUT) {
            console.debug('[Yjs] 用户超时，标记为离线:', user.name)
            return
          }
        }

        activePeers.push(user)
      })

      setPeers(activePeers)

      if (changes.added.length > 0 || changes.removed.length > 0) {
        console.debug('[Yjs] 在线用户变化:', {
          added: changes.added.length,
          removed: changes.removed.length,
          total: activePeers.length,
        })
      }
    }

    store.awareness.on('change', handleAwarenessChange)

    const unsubscribeSync = subscribeSyncStatus((status) => {
      setSyncStatus(status)
      
      switch (status.phase) {
        case 'idle':
          setConnectionStatus('disconnected')
          break
        case 'connecting':
          setConnectionStatus('connecting')
          break
        case 'syncing':
          setConnectionStatus('connecting')
          break
        case 'synced':
          setConnectionStatus('connected')
          updateAwareness()
          break
        case 'error':
          setConnectionStatus('disconnected')
          break
      }
    })

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      store.text.unobserve(handleYTextEvent)
      store.awareness.off('change', handleAwarenessChange)
      unsubscribeSync()
      awarenessTimeoutRef.current.forEach((timeout) => clearTimeout(timeout))
      awarenessTimeoutRef.current.clear()
    }
  }, [updateAwareness, roomId])

  useEffect(() => {
    const interval = setInterval(() => {
      if (isOnline && isInitialized) {
        updateAwareness()
      }
    }, 10000)

    return () => clearInterval(interval)
  }, [isOnline, isInitialized, updateAwareness])

  return {
    content,
    setContent: updateContent,
    insertText,
    deleteText,
    peers,
    connectionStatus,
    isOnline,
    roomId,
    joinRoom,
    leaveRoom,
    setUserName,
    isInitialized,
    userId: userIdRef.current,
    userName: userNameRef.current,
    userColor: userColorRef.current,
    syncStatus,
  }
}
