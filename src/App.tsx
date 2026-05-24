import { useState, useEffect } from 'react'
import { Users, Settings, Columns, PanelLeft, PanelRight, Trash2, Clock } from 'lucide-react'
import { CodeMirrorEditor } from '@/components/Editor/CodeMirror'
import { Toolbar } from '@/components/Editor/Toolbar'
import { MarkdownPreview } from '@/components/Preview/MarkdownPreview'
import { CollabSidebar } from '@/components/Collaboration/Sidebar'
import { OfflineBadge } from '@/components/Status/OfflineBadge'
import { TimeMachine } from '@/components/VersionTimeMachine/TimeMachine'
import { useYjs } from '@/hooks/useYjs'
import { getYjsStore } from '@/store/yjs'
import { clearImageCache } from '@/store/imageCache'

type LayoutMode = 'split' | 'editor' | 'preview'

function App() {
  const { isInitialized, joinRoom, roomId } = useYjs()
  const [collabOpen, setCollabOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [timeMachineOpen, setTimeMachineOpen] = useState(false)
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('split')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const roomParam = params.get('room')
    if (roomParam && !roomId) {
      joinRoom(roomParam)
    }
  }, [joinRoom, roomId])

  const handleClear = () => {
    if (confirm('确定要清空所有内容吗？')) {
      const store = getYjsStore()
      if (store) {
        store.text.delete(0, store.text.length)
      }
    }
  }

  const handleClearCache = async () => {
    if (confirm('确定要清除图片缓存吗？')) {
      await clearImageCache()
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_CACHE' })
      }
    }
  }

  if (!isInitialized) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-900">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-400">加载中...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-900 overflow-hidden">
      <header className="flex items-center justify-between px-4 py-2 bg-slate-800 border-b border-slate-700 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-emerald-400 to-cyan-500 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">M</span>
            </div>
            <h1 className="font-semibold text-white text-sm">离线 Markdown 编辑器</h1>
          </div>
          <OfflineBadge />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-700 rounded-lg p-1">
            <button
              onClick={() => setLayoutMode('editor')}
              className={`p-1.5 rounded transition-colors ${
                layoutMode === 'editor' 
                  ? 'bg-slate-600 text-white' 
                  : 'text-slate-400 hover:text-white'
              }`}
              title="仅编辑器"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLayoutMode('split')}
              className={`p-1.5 rounded transition-colors ${
                layoutMode === 'split' 
                  ? 'bg-slate-600 text-white' 
                  : 'text-slate-400 hover:text-white'
              }`}
              title="分屏视图"
            >
              <Columns className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLayoutMode('preview')}
              className={`p-1.5 rounded transition-colors ${
                layoutMode === 'preview' 
                  ? 'bg-slate-600 text-white' 
                  : 'text-slate-400 hover:text-white'
              }`}
              title="仅预览"
            >
              <PanelRight className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => setCollabOpen(!collabOpen)}
            className={`p-2 rounded-lg transition-colors ${
              collabOpen 
                ? 'bg-emerald-600 text-white' 
                : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
            }`}
            title="协作面板"
          >
            <Users className="w-4 h-4" />
          </button>

          <button
            onClick={() => setTimeMachineOpen(!timeMachineOpen)}
            className={`p-2 rounded-lg transition-colors ${
              timeMachineOpen 
                ? 'bg-purple-600 text-white' 
                : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
            }`}
            title="版本时光机"
          >
            <Clock className="w-4 h-4" />
          </button>

          <button
            onClick={() => setSettingsOpen(!settingsOpen)}
            className="p-2 rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors"
            title="设置"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      <Toolbar onClear={handleClear} />

      <div className="flex-1 flex overflow-hidden">
        {layoutMode !== 'preview' && (
          <div className={`${
            layoutMode === 'split' ? 'w-1/2' : 'w-full'
          } h-full border-r border-slate-700`}>
            <CodeMirrorEditor />
          </div>
        )}
        
        {layoutMode !== 'editor' && (
          <div className={`${
            layoutMode === 'split' ? 'w-1/2' : 'w-full'
          } h-full`}>
            <MarkdownPreview />
          </div>
        )}
      </div>

      <CollabSidebar isOpen={collabOpen} onClose={() => setCollabOpen(false)} />

      <TimeMachine isOpen={timeMachineOpen} onClose={() => setTimeMachineOpen(false)} />

      {settingsOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setSettingsOpen(false)}>
          <div className="bg-slate-800 rounded-xl p-6 w-96 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-white mb-4">设置</h3>
            
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-medium text-slate-300 mb-2">缓存管理</h4>
                <button
                  onClick={handleClearCache}
                  className="w-full flex items-center gap-2 px-4 py-2 bg-red-600/20 text-red-400 rounded-lg hover:bg-red-600/30 text-sm"
                >
                  <Trash2 className="w-4 h-4" />
                  清除图片缓存
                </button>
              </div>

              <div className="pt-4 border-t border-slate-700">
                <h4 className="text-sm font-medium text-slate-300 mb-2">关于</h4>
                <p className="text-xs text-slate-500">
                  基于 Yjs CRDT 的协作式 Markdown 编辑器，支持 WebRTC P2P 同步和离线编辑。
                </p>
              </div>
            </div>

            <button
              onClick={() => setSettingsOpen(false)}
              className="mt-6 w-full px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-600 text-sm"
            >
              关闭
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
