import { useMemo } from 'react'
import { DiffResult, DiffChunk } from '@/store/versionHistory'

interface DiffViewerProps {
  diff: DiffResult
  showUnchanged?: boolean
}

export function DiffViewer({ diff, showUnchanged = false }: DiffViewerProps) {
  const filteredChunks = useMemo(() => {
    if (showUnchanged) {
      return diff.diff
    }
    return diff.diff.filter((chunk) => chunk.type !== 'unchanged')
  }, [diff, showUnchanged])

  return (
    <div className="h-full overflow-auto font-mono text-sm">
      <div className="sticky top-0 bg-slate-800 border-b border-slate-700 px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-4 text-xs">
          <span className="text-emerald-400">+{diff.added} 新增</span>
          <span className="text-red-400">-{diff.removed} 删除</span>
          <span className="text-slate-400">{diff.changed} 变更</span>
        </div>
      </div>
      
      <div className="p-4">
        {filteredChunks.length === 0 ? (
          <div className="text-slate-500 text-center py-8">
            没有差异
          </div>
        ) : (
          <pre className="whitespace-pre-wrap break-words">
            {filteredChunks.map((chunk: DiffChunk, index: number) => (
              <div
                key={index}
                className={`flex py-0.5 px-2 rounded ${
                  chunk.type === 'added'
                    ? 'bg-emerald-900/30 text-emerald-300'
                    : chunk.type === 'removed'
                    ? 'bg-red-900/30 text-red-300 line-through'
                    : 'text-slate-400'
                }`}
              >
                <span className="w-12 text-slate-600 flex-shrink-0 text-right pr-4 select-none">
                  {chunk.lineNumber}
                </span>
                <span className="w-6 flex-shrink-0 select-none">
                  {chunk.type === 'added' && '+'}
                  {chunk.type === 'removed' && '-'}
                  {chunk.type === 'unchanged' && ' '}
                </span>
                <span>{chunk.content || ' '}</span>
              </div>
            ))}
          </pre>
        )}
      </div>
    </div>
  )
}
