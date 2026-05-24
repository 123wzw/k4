import * as Y from 'yjs'
import { openDB, IDBPDatabase } from 'idb'

export interface VersionSnapshot {
  id: string
  timestamp: number
  stateVector: Uint8Array
  snapshot: Uint8Array
  content: string
  label?: string
  size: number
}

export interface DiffResult {
  added: number
  removed: number
  changed: number
  diff: DiffChunk[]
}

export interface DiffChunk {
  type: 'added' | 'removed' | 'unchanged'
  content: string
  lineNumber: number
}

const DB_NAME = 'markdown-version-history'
const STORE_NAME = 'versions'
const MAX_VERSIONS = 100
const SNAPSHOT_INTERVAL = 5000

let db: IDBPDatabase | null = null
let snapshotTimer: number | null = null
let lastSnapshotTime = 0
let lastContentHash = ''

async function getDB(): Promise<IDBPDatabase> {
  if (db) return db

  db = await openDB(DB_NAME, 1, {
    upgrade(db) {
      const store = db.createObjectStore(STORE_NAME, {
        keyPath: 'id',
      })
      store.createIndex('timestamp', 'timestamp', { unique: false })
    },
  })

  return db
}

export async function saveVersion(
  doc: Y.Doc,
  content: string,
  label?: string
): Promise<string | null> {
  try {
    const db = await getDB()
    const stateVector = Y.encodeStateVector(doc)
    const snapshot = Y.encodeStateAsUpdate(doc)
    const contentHash = hashString(content)

    if (contentHash === lastContentHash) {
      return null
    }

    lastContentHash = contentHash

    const version: VersionSnapshot = {
      id: `v_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Date.now(),
      stateVector,
      snapshot,
      content,
      label,
      size: snapshot.length + stateVector.length,
    }

    await db.add(STORE_NAME, version)
    await cleanupOldVersions()

    return version.id
  } catch (error) {
    console.error('[VersionHistory] 保存版本失败:', error)
    return null
  }
}

async function cleanupOldVersions(): Promise<void> {
  const db = await getDB()
  const count = await db.count(STORE_NAME)
  
  if (count > MAX_VERSIONS) {
    const allVersions = await db.getAllFromIndex(
      STORE_NAME,
      'timestamp'
    ) as VersionSnapshot[]
    
    const toDelete = allVersions.slice(0, count - MAX_VERSIONS)
    for (const version of toDelete) {
      await db.delete(STORE_NAME, version.id)
    }
  }
}

export async function getVersion(id: string): Promise<VersionSnapshot | null> {
  const db = await getDB()
  return (await db.get(STORE_NAME, id)) || null
}

export async function getAllVersions(): Promise<VersionSnapshot[]> {
  const db = await getDB()
  const versions = (await db.getAllFromIndex(
    STORE_NAME,
    'timestamp'
  )) as VersionSnapshot[]
  return versions.reverse()
}

export async function getVersionsByTimeRange(
  startTime: number,
  endTime: number
): Promise<VersionSnapshot[]> {
  const db = await getDB()
  const allVersions = (await db.getAllFromIndex(
    STORE_NAME,
    'timestamp'
  )) as VersionSnapshot[]
  return allVersions.filter(
    (v) => v.timestamp >= startTime && v.timestamp <= endTime
  )
}

export async function restoreVersion(
  doc: Y.Doc,
  versionId: string
): Promise<boolean> {
  try {
    const version = await getVersion(versionId)
    if (!version) return false

    doc.transact(() => {
      const text = doc.getText('markdown')
      text.delete(0, text.length)
      Y.applyUpdate(doc, version.snapshot)
    })

    return true
  } catch (error) {
    console.error('[VersionHistory] 恢复版本失败:', error)
    return false
  }
}

export async function deleteVersion(id: string): Promise<void> {
  const db = await getDB()
  await db.delete(STORE_NAME, id)
}

export async function clearAllVersions(): Promise<void> {
  const db = await getDB()
  await db.clear(STORE_NAME)
}

export function diffVersions(
  versionA: VersionSnapshot,
  versionB: VersionSnapshot
): DiffResult {
  return diffContents(versionA.content, versionB.content)
}

export function diffContents(oldContent: string, newContent: string): DiffResult {
  const oldLines = oldContent.split('\n')
  const newLines = newContent.split('\n')

  const diff: DiffChunk[] = []
  let added = 0
  let removed = 0
  let changed = 0

  const dp: number[][] = Array(oldLines.length + 1)
    .fill(null)
    .map(() => Array(newLines.length + 1).fill(0))

  for (let i = 1; i <= oldLines.length; i++) {
    for (let j = 1; j <= newLines.length; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1])
      }
    }
  }

  let i = oldLines.length
  let j = newLines.length
  const result: { type: 'added' | 'removed' | 'unchanged'; content: string; line: number }[] = []

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      result.unshift({ type: 'unchanged', content: oldLines[i - 1], line: i })
      i--
      j--
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      result.unshift({ type: 'added', content: newLines[j - 1], line: j })
      j--
    } else {
      result.unshift({ type: 'removed', content: oldLines[i - 1], line: i })
      i--
    }
  }

  let currentLine = 1
  result.forEach((chunk) => {
    diff.push({
      type: chunk.type,
      content: chunk.content,
      lineNumber: currentLine,
    })

    if (chunk.type === 'added') added++
    else if (chunk.type === 'removed') removed++
    
    if (chunk.type !== 'unchanged') {
      changed++
    }
    
    currentLine++
  })

  return { added, removed, changed, diff }
}

export function startAutoSnapshot(doc: Y.Doc, getContent: () => string): () => void {
  if (snapshotTimer) {
    window.clearInterval(snapshotTimer)
  }

  const checkAndSnapshot = async () => {
    const now = Date.now()
    if (now - lastSnapshotTime >= SNAPSHOT_INTERVAL) {
      const content = getContent()
      if (content && content.trim().length > 0) {
        await saveVersion(doc, content)
        lastSnapshotTime = now
      }
    }
  }

  snapshotTimer = window.setInterval(checkAndSnapshot, 1000)

  return () => {
    if (snapshotTimer) {
      window.clearInterval(snapshotTimer)
      snapshotTimer = null
    }
  }
}

export function stopAutoSnapshot(): void {
  if (snapshotTimer) {
    window.clearInterval(snapshotTimer)
    snapshotTimer = null
  }
}

export async function addVersionLabel(
  id: string,
  label: string
): Promise<boolean> {
  try {
    const db = await getDB()
    const version = await db.get(STORE_NAME, id)
    if (!version) return false

    version.label = label
    await db.put(STORE_NAME, version)
    return true
  } catch (error) {
    console.error('[VersionHistory] 添加标签失败:', error)
    return false
  }
}

export async function getStorageStats(): Promise<{
  count: number
  totalSize: number
  oldest: number | null
  newest: number | null
}> {
  const db = await getDB()
  const versions = (await db.getAll(STORE_NAME)) as VersionSnapshot[]

  if (versions.length === 0) {
    return { count: 0, totalSize: 0, oldest: null, newest: null }
  }

  const sorted = versions.sort((a, b) => a.timestamp - b.timestamp)
  const totalSize = versions.reduce((sum, v) => sum + v.size, 0)

  return {
    count: versions.length,
    totalSize,
    oldest: sorted[0].timestamp,
    newest: sorted[sorted.length - 1].timestamp,
  }
}

function hashString(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash + char) | 0
  }
  return hash.toString()
}
