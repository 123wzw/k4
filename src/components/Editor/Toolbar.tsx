import { useCallback, useRef } from 'react'
import { 
  Bold, Italic, Strikethrough, Code, Heading1, Heading2, Heading3,
  List, ListOrdered, Quote, Link, Image, FileDown, Copy, Trash2
} from 'lucide-react'
import { getYjsStore } from '@/store/yjs'

interface ToolbarProps {
  onExport?: () => void
  onClear?: () => void
}

export function Toolbar({ onExport, onClear }: ToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const insertMarkdown = useCallback((before: string, after: string = '') => {
    const store = getYjsStore()
    if (!store) return

    const text = store.text
    const cursorPos = text.length
    
    text.insert(cursorPos, before + after)
  }, [])

  const insertHeading = useCallback((level: number) => {
    const prefix = '#'.repeat(level) + ' '
    insertMarkdown('\n' + prefix, '\n')
  }, [insertMarkdown])

  const insertLink = useCallback(() => {
    const url = prompt('请输入链接地址:', 'https://')
    if (url) {
      insertMarkdown(`[链接文本](${url})`, '')
    }
  }, [insertMarkdown])

  const insertImage = useCallback(() => {
    const url = prompt('请输入图片地址:', 'https://')
    if (url) {
      insertMarkdown(`![图片描述](${url})`, '')
    }
  }, [insertMarkdown])

  const handleImageUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      const base64 = e.target?.result as string
      insertMarkdown(`![${file.name}](${base64})`, '')
    }
    reader.readAsDataURL(file)
  }, [insertMarkdown])

  const handleExport = useCallback(() => {
    const store = getYjsStore()
    if (!store) return

    const content = store.text.toString()
    const blob = new Blob([content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    
    const a = document.createElement('a')
    a.href = url
    a.download = 'document.md'
    a.click()
    
    URL.revokeObjectURL(url)
    onExport?.()
  }, [onExport])

  const handleCopy = useCallback(() => {
    const store = getYjsStore()
    if (!store) return

    const content = store.text.toString()
    navigator.clipboard.writeText(content)
  }, [])

  const toolButtons = [
    { icon: <Heading1 size={18} />, title: '一级标题', onClick: () => insertHeading(1) },
    { icon: <Heading2 size={18} />, title: '二级标题', onClick: () => insertHeading(2) },
    { icon: <Heading3 size={18} />, title: '三级标题', onClick: () => insertHeading(3) },
    { type: 'divider' },
    { icon: <Bold size={18} />, title: '粗体', onClick: () => insertMarkdown('**', '**') },
    { icon: <Italic size={18} />, title: '斜体', onClick: () => insertMarkdown('*', '*') },
    { icon: <Strikethrough size={18} />, title: '删除线', onClick: () => insertMarkdown('~~', '~~') },
    { icon: <Code size={18} />, title: '代码', onClick: () => insertMarkdown('`', '`') },
    { type: 'divider' },
    { icon: <List size={18} />, title: '无序列表', onClick: () => insertMarkdown('\n- ', '') },
    { icon: <ListOrdered size={18} />, title: '有序列表', onClick: () => insertMarkdown('\n1. ', '') },
    { icon: <Quote size={18} />, title: '引用', onClick: () => insertMarkdown('\n> ', '') },
    { type: 'divider' },
    { icon: <Link size={18} />, title: '插入链接', onClick: insertLink },
    { icon: <Image size={18} />, title: '插入图片', onClick: insertImage },
    { type: 'divider' },
    { icon: <FileDown size={18} />, title: '导出', onClick: handleExport },
    { icon: <Copy size={18} />, title: '复制全部', onClick: handleCopy },
    { icon: <Trash2 size={18} />, title: '清空', onClick: onClear },
  ]

  return (
    <div className="flex items-center gap-1 px-3 py-2 bg-slate-800 border-b border-slate-700 flex-wrap">
      {toolButtons.map((btn, idx) => 
        btn.type === 'divider' ? (
          <div key={idx} className="w-px h-5 bg-slate-600 mx-1" />
        ) : (
          <button
            key={idx}
            onClick={btn.onClick}
            title={btn.title}
            className="p-2 rounded text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
          >
            {btn.icon}
          </button>
        )
      )}
      
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />
    </div>
  )
}
