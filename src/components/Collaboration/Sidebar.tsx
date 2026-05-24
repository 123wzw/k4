import { useState } from 'react'
import { Users, Link2, Copy, Check, X, Share2, LogOut } from 'lucide-react'
import { useYjs } from '@/hooks/useYjs'
import { v4 as uuidv4 } from 'uuid'

interface CollabSidebarProps {
  isOpen: boolean
  onClose: () => void
}

export function CollabSidebar({ isOpen, onClose }: CollabSidebarProps) {
  const { peers, roomId, joinRoom, leaveRoom, userName, setUserName, userColor } = useYjs()
  const [newRoomId, setNewRoomId] = useState('')
  const [copied, setCopied] = useState(false)
  const [editName, setEditName] = useState(false)
  const [tempName, setTempName] = useState(userName)

  const createRoom = () => {
    const room = uuidv4().slice(0, 8)
    joinRoom(room)
  }

  const handleJoinRoom = () => {
    if (newRoomId.trim()) {
      joinRoom(newRoomId.trim())
      setNewRoomId('')
    }
  }

  const copyRoomLink = () => {
    const url = `${window.location.origin}?room=${roomId}`
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleSaveName = () => {
    if (tempName.trim()) {
      setUserName(tempName.trim())
    }
    setEditName(false)
  }

  if (!isOpen) return null

  return (
    <div className="fixed right-0 top-0 h-full w-80 bg-slate-900 border-l border-slate-700 shadow-xl z-50 flex flex-col">
      <div className="flex items-center justify-between p-4 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-emerald-400" />
          <h3 className="font-semibold text-white">协作面板</h3>
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 border-b border-slate-700">
        <p className="text-sm text-slate-400 mb-2">当前用户</p>
        {editName ? (
          <div className="flex gap-2">
            <input
              type="text"
              value={tempName}
              onChange={(e) => setTempName(e.target.value)}
              className="flex-1 px-3 py-1.5 bg-slate-800 border border-slate-600 rounded text-white text-sm focus:outline-none focus:border-emerald-500"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
            />
            <button
              onClick={handleSaveName}
              className="px-3 py-1.5 bg-emerald-600 text-white text-sm rounded hover:bg-emerald-700"
            >
              保存
            </button>
          </div>
        ) : (
          <div
            className="flex items-center gap-3 cursor-pointer hover:bg-slate-800 p-2 rounded"
            onClick={() => {
              setTempName(userName)
              setEditName(true)
            }}
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium"
              style={{ backgroundColor: userColor }}
            >
              {userName.charAt(0).toUpperCase()}
            </div>
            <span className="text-white text-sm flex-1">{userName}</span>
            <span className="text-xs text-slate-500">点击修改</span>
          </div>
        )}
      </div>

      <div className="p-4 border-b border-slate-700">
        <p className="text-sm text-slate-400 mb-3">房间</p>
        {roomId ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 p-3 bg-slate-800 rounded-lg">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-white text-sm font-mono flex-1">{roomId}</span>
              <button
                onClick={copyRoomLink}
                className="p-1.5 hover:bg-slate-700 rounded text-slate-400 hover:text-white"
                title="复制链接"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            <button
              onClick={leaveRoom}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-red-600/20 text-red-400 rounded-lg hover:bg-red-600/30 text-sm"
            >
              <LogOut className="w-4 h-4" />
              离开房间
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              onClick={createRoom}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 text-sm"
            >
              <Share2 className="w-4 h-4" />
              创建协作房间
            </button>
            <div className="flex gap-2">
              <input
                type="text"
                value={newRoomId}
                onChange={(e) => setNewRoomId(e.target.value)}
                placeholder="输入房间 ID"
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-600 rounded text-white text-sm focus:outline-none focus:border-emerald-500"
                onKeyDown={(e) => e.key === 'Enter' && handleJoinRoom()}
              />
              <button
                onClick={handleJoinRoom}
                className="px-4 py-2 bg-slate-700 text-white rounded hover:bg-slate-600 text-sm"
              >
                加入
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-auto p-4">
        <p className="text-sm text-slate-400 mb-3">
          在线用户 ({peers.length})
        </p>
        <div className="space-y-2">
          {peers.map((peer, idx) => (
            <div
              key={idx}
              className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg"
            >
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium"
                style={{ backgroundColor: peer.color }}
              >
                {peer.name.charAt(0).toUpperCase()}
              </div>
              <span className="text-white text-sm">{peer.name}</span>
              <div className="ml-auto w-2 h-2 rounded-full bg-emerald-500" />
            </div>
          ))}
          {peers.length === 0 && (
            <p className="text-slate-500 text-sm text-center py-4">
              暂无其他用户
            </p>
          )}
        </div>
      </div>

      <div className="p-4 border-t border-slate-700 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <Link2 className="w-3 h-3" />
          <span>WebRTC P2P 连接</span>
        </div>
      </div>
    </div>
  )
}
