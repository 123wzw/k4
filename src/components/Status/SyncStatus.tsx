import { useState, useEffect } from 'react'
import { Wifi, WifiOff, RefreshCw, Check, AlertTriangle, Users, Database } from 'lucide-react'
import { subscribeSyncStatus, SyncStatus as SyncStatusType } from '@/store/yjs'

interface SyncStatusProps {
  showDetails?: boolean
}

export function SyncStatus({ showDetails = false }: SyncStatusProps) {
  const [status, setStatus] = useState<SyncStatusType>({
    phase: 'idle',
    progress: 0,
    peerCount: 0,
  })

  useEffect(() => {
    const unsubscribe = subscribeSyncStatus(setStatus)
    return () => {
      unsubscribe()
    }
  }, [])

  const getStatusConfig = () => {
    switch (status.phase) {
      case 'idle':
        return {
          icon: <WifiOff className="w-3.5 h-3.5" />,
          text: '未连接',
          color: 'text-slate-400',
          bgColor: 'bg-slate-600',
        }
      case 'connecting':
        return {
          icon: <RefreshCw className="w-3.5 h-3.5 animate-spin" />,
          text: '连接中',
          color: 'text-amber-400',
          bgColor: 'bg-amber-500/20',
        }
      case 'syncing':
        return {
          icon: <RefreshCw className="w-3.5 h-3.5 animate-spin" />,
          text: '同步中',
          color: 'text-blue-400',
          bgColor: 'bg-blue-500/20',
        }
      case 'synced':
        return {
          icon: <Check className="w-3.5 h-3.5" />,
          text: '已同步',
          color: 'text-emerald-400',
          bgColor: 'bg-emerald-500/20',
        }
      case 'error':
        return {
          icon: <AlertTriangle className="w-3.5 h-3.5" />,
          text: '连接错误',
          color: 'text-red-400',
          bgColor: 'bg-red-500/20',
        }
      default:
        return {
          icon: <WifiOff className="w-3.5 h-3.5" />,
          text: '未知',
          color: 'text-slate-400',
          bgColor: 'bg-slate-600',
        }
    }
  }

  const config = getStatusConfig()

  return (
    <div className="flex items-center gap-3">
      <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full ${config.bgColor}`}>
        <span className={config.color}>{config.icon}</span>
        <span className={`text-xs font-medium ${config.color}`}>{config.text}</span>
        {status.phase === 'syncing' && (
          <span className="text-xs text-slate-400">{status.progress}%</span>
        )}
      </div>

      {showDetails && (
        <>
          {status.peerCount > 0 && (
            <div className="flex items-center gap-1 text-xs text-slate-400">
              <Users className="w-3.5 h-3.5" />
              <span>{status.peerCount} 个对等端</span>
            </div>
          )}

          {status.phase === 'error' && (
            <button
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
              onClick={() => window.location.reload()}
            >
              <RefreshCw className="w-3 h-3" />
              重试
            </button>
          )}
        </>
      )}
    </div>
  )
}
