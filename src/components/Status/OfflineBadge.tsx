import { useEffect, useState } from 'react'
import { Wifi, WifiOff, HardDrive, Database } from 'lucide-react'
import { getCacheStats } from '@/store/imageCache'
import { SyncStatus } from './SyncStatus'

export function OfflineBadge() {
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [cacheStats, setCacheStats] = useState({ count: 0, size: 0 })

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    getCacheStats().then(setCacheStats)

    const interval = setInterval(() => {
      getCacheStats().then(setCacheStats)
    }, 5000)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      clearInterval(interval)
    }
  }, [])

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  }

  return (
    <div className="flex items-center gap-4">
      <SyncStatus showDetails={true} />
      
      <div className="flex items-center gap-2">
        {isOnline ? (
          <>
            <Wifi className="w-4 h-4 text-emerald-400" />
            <span className="text-xs text-emerald-400">在线</span>
          </>
        ) : (
          <>
            <WifiOff className="w-4 h-4 text-amber-400" />
            <span className="text-xs text-amber-400">离线</span>
          </>
        )}
      </div>

      <div className="flex items-center gap-2 text-slate-400">
        <Database className="w-4 h-4" />
        <span className="text-xs">
          <HardDrive className="w-3 h-3 inline mr-1" />
          {cacheStats.count} 张图片 ({formatSize(cacheStats.size)})
        </span>
      </div>
    </div>
  )
}
