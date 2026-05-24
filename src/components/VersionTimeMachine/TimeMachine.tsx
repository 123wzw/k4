import { useState, useEffect, useCallback, useMemo } from 'react'
import { 
  Clock, Play, Pause, RotateCcw, Save, Trash2, Tag, 
  Eye, EyeOff, ChevronLeft, ChevronRight, Diff, X
} from 'lucide-react'
import { 
  VersionSnapshot, 
  getAllVersions, 
  restoreVersion, 
  deleteVersion, 
  addVersionLabel,
  diffVersions,
  DiffResult,
  startAutoSnapshot,
  stopAutoSnapshot,
  saveVersion,
  getStorageStats
} from '@/store/versionHistory'
import { getYjsStore } from '@/store/yjs'
import { DiffViewer } from './DiffViewer'

interface TimeMachineProps {
  isOpen: boolean
  onClose: () => void
}

export function TimeMachine({ isOpen, onClose }: TimeMachineProps) {
  const [versions, setVersions] = useState<VersionSnapshot[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [autoSnapshot, setAutoSnapshot] = useState(true)
  const [selectedVersion, setSelectedVersion] = useState<string | null>(null)
  const [compareVersion, setCompareVersion] = useState<string | null>(null)
  const [diffResult, setDiffResult] = useState<DiffResult | null>(null)
  const [showDiff, setShowDiff] = useState(false)
  const [editingLabel, setEditingLabel] = useState<string | null>(null)
  const [labelInput, setLabelInput] = useState('')
  const [stats, setStats] = useState({ count: 0, totalSize: 0 })

  const loadVersions = useCallback(async () => {
    const allVersions = await getAllVersions()
    setVersions(allVersions)
    if (allVersions.length > 0 && currentIndex === 0) {
      setCurrentIndex(0)
      setSelectedVersion(allVersions[0].id)
    }
    const storageStats = await getStorageStats()
    setStats(storageStats)
  }, [currentIndex])

  useEffect(() => {
    if (isOpen) {
      loadVersions()
    }
  }, [isOpen, loadVersions])

  useEffect(() => {
    const store = getYjsStore()
    if (!store) return

    if (autoSnapshot) {
      const stop = startAutoSnapshot(store.doc, () => store.text.toString())
      return stop
    } else {
      stopAutoSnapshot()
    }
  }, [autoSnapshot])

  useEffect(() => {
    if (!isPlaying || versions.length <= 1) return

    const interval = setInterval(() => {
      setCurrentIndex((prev) => {
        if (prev >= versions.length - 1) {
          setIsPlaying(false)
          return 0
        }
        return prev + 1
      })
    }, 500)

    return () => clearInterval(interval)
  }, [isPlaying, versions.length])

  useEffect(() => {
    if (selectedVersion && compareVersion) {
      const versionA = versions.find((v) => v.id === selectedVersion)
      const versionB = versions.find((v) => v.id === compareVersion)
      if (versionA && versionB) {
        const diff = diffVersions(versionB, versionA)
        setDiffResult(diff)
      }
    } else {
      setDiffResult(null)
    }
  }, [selectedVersion, compareVersion, versions])

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const index = parseInt(e.target.value)
    setCurrentIndex(index)
    setSelectedVersion(versions[index]?.id || null)
  }

  const handleRestore = async (versionId: string) => {
    const store = getYjsStore()
    if (!store) return

    if (confirm('确定要恢复到此版本吗？当前内容将被覆盖。')) {
      const success = await restoreVersion(store.doc, versionId)
      if (success) {
        alert('版本恢复成功！')
      }
    }
  }

  const handleDelete = async (versionId: string) => {
    if (confirm('确定要删除此版本吗？')) {
      await deleteVersion(versionId)
      await loadVersions()
      if (selectedVersion === versionId) {
        setSelectedVersion(null)
      }
      if (compareVersion === versionId) {
        setCompareVersion(null)
      }
    }
  }

  const handleSaveSnapshot = async () => {
    const store = getYjsStore()
    if (!store) return

    const label = prompt('请输入版本标签（可选）:')
    await saveVersion(store.doc, store.text.toString(), label || undefined)
    await loadVersions()
  }

  const handleSaveLabel = async (versionId: string) => {
    if (labelInput.trim()) {
      await addVersionLabel(versionId, labelInput.trim())
      await loadVersions()
    }
    setEditingLabel(null)
    setLabelInput('')
  }

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp)
    return date.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  }

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  }

  const currentVersion = versions[currentIndex]

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 rounded-xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl border border-slate-700">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg flex items-center justify-center">
              <Clock className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">版本时光机</h2>
              <p className="text-xs text-slate-400">
                {stats.count} 个版本 · {formatSize(stats.totalSize)}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => setAutoSnapshot(!autoSnapshot)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs ${
                autoSnapshot
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'bg-slate-700 text-slate-400'
              }`}
            >
              {autoSnapshot ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              自动记录
            </button>
            <button
              onClick={handleSaveSnapshot}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs hover:bg-emerald-700"
            >
              <Save className="w-3 h-3" />
              保存快照
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-6 py-4 border-b border-slate-700">
          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                setCurrentIndex((prev) => Math.max(0, prev - 1))
                setSelectedVersion(versions[Math.max(0, currentIndex - 1)]?.id || null)
              }}
              disabled={currentIndex === 0 || versions.length === 0}
              className="p-2 bg-slate-700 rounded-lg text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-600"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex-1">
              <input
                type="range"
                min="0"
                max={Math.max(0, versions.length - 1)}
                value={currentIndex}
                onChange={handleSliderChange}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer slider"
                style={{
                  background: `linear-gradient(to right, #a855f7 ${(currentIndex / Math.max(1, versions.length - 1)) * 100}%, #334155 ${(currentIndex / Math.max(1, versions.length - 1)) * 100}%)`
                }}
              />
            </div>

            <button
              onClick={() => {
                setCurrentIndex((prev) => Math.min(versions.length - 1, prev + 1))
                setSelectedVersion(versions[Math.min(versions.length - 1, currentIndex + 1)]?.id || null)
              }}
              disabled={currentIndex >= versions.length - 1 || versions.length === 0}
              className="p-2 bg-slate-700 rounded-lg text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-600"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className={`p-2 rounded-lg text-white ${
                isPlaying
                  ? 'bg-purple-600 hover:bg-purple-700'
                  : 'bg-slate-700 hover:bg-slate-600'
              }`}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
          </div>

          {currentVersion && (
            <div className="mt-3 flex items-center justify-between text-sm">
              <div className="text-slate-300">
                <span className="text-slate-500">当前版本:</span>{' '}
                <span className="font-mono">{formatTime(currentVersion.timestamp)}</span>
                {currentVersion.label && (
                  <span className="ml-2 px-2 py-0.5 bg-purple-500/20 text-purple-400 rounded text-xs">
                    {currentVersion.label}
                  </span>
                )}
              </div>
              <div className="text-slate-500">
                {currentIndex + 1} / {versions.length}
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 flex overflow-hidden">
          <div className="w-80 border-r border-slate-700 flex flex-col">
            <div className="px-4 py-2 border-b border-slate-700 flex items-center justify-between">
              <span className="text-sm text-slate-400">版本列表</span>
              <button
                onClick={() => setShowDiff(!showDiff)}
                className={`flex items-center gap-1 text-xs px-2 py-1 rounded ${
                  showDiff
                    ? 'bg-purple-500/20 text-purple-400'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Diff className="w-3 h-3" />
                对比
              </button>
            </div>
            
            <div className="flex-1 overflow-auto">
              {versions.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-500 text-sm">
                  <Clock className="w-8 h-8 mb-2 opacity-50" />
                  暂无版本记录
                </div>
              ) : (
                versions.map((version, index) => (
                  <div
                    key={version.id}
                    className={`px-4 py-3 border-b border-slate-700/50 cursor-pointer transition-colors ${
                      selectedVersion === version.id
                        ? 'bg-purple-500/10 border-l-2 border-l-purple-500'
                        : 'hover:bg-slate-800'
                    } ${
                      compareVersion === version.id
                        ? 'bg-emerald-500/10 border-r-2 border-r-emerald-500'
                        : ''
                    }`}
                    onClick={() => {
                      if (showDiff && compareVersion) {
                        setSelectedVersion(version.id)
                      } else if (showDiff && !compareVersion) {
                        setCompareVersion(version.id)
                      } else {
                        setSelectedVersion(version.id)
                        setCurrentIndex(index)
                      }
                    }}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-white font-mono">
                        {formatTime(version.timestamp)}
                      </span>
                      {compareVersion === version.id && (
                        <span className="text-xs text-emerald-400 bg-emerald-500/20 px-1.5 py-0.5 rounded">
                          基准
                        </span>
                      )}
                    </div>
                    
                    {version.label && (
                      <div className="flex items-center gap-2 mb-2">
                        {editingLabel === version.id ? (
                          <div className="flex items-center gap-1 flex-1">
                            <input
                              type="text"
                              value={labelInput}
                              onChange={(e) => setLabelInput(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && handleSaveLabel(version.id)}
                              className="flex-1 px-2 py-0.5 bg-slate-700 border border-slate-600 rounded text-xs text-white focus:outline-none focus:border-purple-500"
                              autoFocus
                              onClick={(e) => e.stopPropagation()}
                            />
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                handleSaveLabel(version.id)
                              }}
                              className="p-1 text-emerald-400 hover:text-emerald-300"
                            >
                              ✓
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-purple-400 bg-purple-500/20 px-2 py-0.5 rounded">
                            {version.label}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{formatSize(version.size)}</span>
                      <div className="flex items-center gap-1">
                        {!version.label && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              setEditingLabel(version.id)
                              setLabelInput('')
                            }}
                            className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white"
                            title="添加标签"
                          >
                            <Tag className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleRestore(version.id)
                          }}
                          className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-emerald-400"
                          title="恢复此版本"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDelete(version.id)
                          }}
                          className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-red-400"
                          title="删除此版本"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="flex-1 flex flex-col bg-slate-850">
            {showDiff && diffResult ? (
              <DiffViewer diff={diffResult} />
            ) : selectedVersion ? (
              <div className="flex flex-col h-full">
                <div className="px-4 py-2 border-b border-slate-700 flex items-center justify-between">
                  <span className="text-sm text-slate-400">内容预览</span>
                  <button
                    onClick={() => setShowDiff(!showDiff)}
                    className="flex items-center gap-1 text-xs text-slate-400 hover:text-white"
                  >
                    <Eye className="w-3 h-3" />
                    {showDiff ? '隐藏对比' : '显示对比'}
                  </button>
                </div>
                <div className="flex-1 overflow-auto p-4">
                  <pre className="whitespace-pre-wrap break-words text-sm text-slate-300 font-mono">
                    {versions.find((v) => v.id === selectedVersion)?.content || ''}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-500">
                <EyeOff className="w-12 h-12 mb-3 opacity-50" />
                <p>选择一个版本查看内容</p>
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-3 border-t border-slate-700 flex items-center justify-between text-xs text-slate-500">
          <span>版本自动每 5 秒保存一次（内容变化时）</span>
          <span>最多保留 100 个版本</span>
        </div>
      </div>
    </div>
  )
}
