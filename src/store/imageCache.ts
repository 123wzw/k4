import { openDB, IDBPDatabase } from 'idb'

interface ImageCacheDB {
  images: {
    key: string
    value: {
      url: string
      blob: Blob
      cachedAt: number
      size: number
    }
    indexes: { 'by-url': string }
  }
}

const DB_NAME = 'markdown-image-cache'
const STORE_NAME = 'images'
const MAX_CACHE_SIZE = 100 * 1024 * 1024
const MAX_IMAGE_SIZE = 5 * 1024 * 1024

let db: IDBPDatabase<ImageCacheDB> | null = null

async function getDB(): Promise<IDBPDatabase<ImageCacheDB>> {
  if (db) return db

  db = await openDB<ImageCacheDB>(DB_NAME, 1, {
    upgrade(db) {
      const store = db.createObjectStore(STORE_NAME, {
        keyPath: 'url',
      })
      store.createIndex('by-url', 'url', { unique: true })
    },
  })

  return db
}

export async function cacheImage(url: string): Promise<string | null> {
  try {
    const response = await fetch(url)
    if (!response.ok) return null

    const blob = await response.blob()
    
    if (blob.size > MAX_IMAGE_SIZE) {
      console.warn('Image too large to cache:', blob.size)
      return null
    }

    const db = await getDB()
    await db.put(STORE_NAME, {
      url,
      blob,
      cachedAt: Date.now(),
      size: blob.size,
    })

    await enforceCacheLimit()

    return URL.createObjectURL(blob)
  } catch (error) {
    console.error('Failed to cache image:', error)
    return null
  }
}

export async function getCachedImage(url: string): Promise<string | null> {
  try {
    const db = await getDB()
    const record = await db.get(STORE_NAME, url)
    
    if (record) {
      return URL.createObjectURL(record.blob)
    }

    const cacheMatch = await caches.match(url)
    if (cacheMatch) {
      const blob = await cacheMatch.blob()
      return URL.createObjectURL(blob)
    }

    return null
  } catch (error) {
    console.error('Failed to get cached image:', error)
    return null
  }
}

export async function getOrCacheImage(url: string): Promise<string | null> {
  const cached = await getCachedImage(url)
  if (cached) return cached

  if (navigator.onLine) {
    return await cacheImage(url)
  }

  return null
}

async function enforceCacheLimit(): Promise<void> {
  const db = await getDB()
  const allImages = await db.getAll(STORE_NAME)
  
  let totalSize = allImages.reduce((sum, img) => sum + img.size, 0)
  
  if (totalSize <= MAX_CACHE_SIZE) return

  const sortedImages = allImages.sort((a, b) => a.cachedAt - b.cachedAt)
  
  for (const img of sortedImages) {
    if (totalSize <= MAX_CACHE_SIZE) break
    await db.delete(STORE_NAME, img.url)
    totalSize -= img.size
  }
}

export async function clearImageCache(): Promise<void> {
  const db = await getDB()
  await db.clear(STORE_NAME)
}

export async function getCacheStats(): Promise<{ count: number; size: number }> {
  try {
    const db = await getDB()
    const allImages = await db.getAll(STORE_NAME)
    
    return {
      count: allImages.length,
      size: allImages.reduce((sum, img) => sum + img.size, 0),
    }
  } catch {
    return { count: 0, size: 0 }
  }
}

export function revokeBlobUrl(url: string): void {
  if (url.startsWith('blob:')) {
    URL.revokeObjectURL(url)
  }
}
