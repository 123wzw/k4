import { useEffect, useState, useCallback } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { getYjsStore } from '@/store/yjs'
import { getOrCacheImage, revokeBlobUrl } from '@/store/imageCache'

export function MarkdownPreview() {
  const [content, setContent] = useState('')
  const [imageUrls, setImageUrls] = useState<Map<string, string>>(new Map())

  useEffect(() => {
    const store = getYjsStore()
    if (!store) return

    setContent(store.text.toString())

    const handleChange = () => {
      setContent(store.text.toString())
    }

    store.text.observe(handleChange)

    return () => {
      store.text.unobserve(handleChange)
    }
  }, [])

  const transformImageUrl = useCallback(async (url: string) => {
    if (url.startsWith('data:') || url.startsWith('blob:')) {
      return url
    }
    
    const cachedUrl = await getOrCacheImage(url)
    if (cachedUrl) {
      setImageUrls((prev) => {
        const newMap = new Map(prev)
        const oldUrl = newMap.get(url)
        if (oldUrl && oldUrl !== cachedUrl) {
          revokeBlobUrl(oldUrl)
        }
        newMap.set(url, cachedUrl)
        return newMap
      })
      return cachedUrl
    }
    
    return url
  }, [])

  useEffect(() => {
    return () => {
      imageUrls.forEach((url) => revokeBlobUrl(url))
    }
  }, [imageUrls])

  return (
    <div className="h-full w-full overflow-auto bg-white">
      <article className="prose prose-slate max-w-none p-8">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeHighlight]}
          components={{
            img: ({ src, alt, ...props }) => {
              const [resolvedSrc, setResolvedSrc] = useState(src)
              const [isLoading, setIsLoading] = useState(true)

              useEffect(() => {
                if (!src) return
                
                const cached = imageUrls.get(src)
                if (cached) {
                  setResolvedSrc(cached)
                  setIsLoading(false)
                  return
                }

                setIsLoading(true)
                transformImageUrl(src).then((url) => {
                  if (url) setResolvedSrc(url)
                  setIsLoading(false)
                })
              }, [src])

              return (
                <span className="relative inline-block">
                  {isLoading && (
                    <span className="absolute inset-0 flex items-center justify-center bg-slate-100 animate-pulse">
                      <span className="text-slate-400 text-sm">加载中...</span>
                    </span>
                  )}
                  <img
                    src={resolvedSrc}
                    alt={alt || ''}
                    className="max-w-full h-auto rounded-lg shadow-md"
                    loading="lazy"
                    {...props}
                  />
                </span>
              )
            },
            code: ({ className, children, ...props }) => {
              const match = /language-(\w+)/.exec(className || '')
              return match ? (
                <code className={`${className} rounded-md`} {...props}>
                  {children}
                </code>
              ) : (
                <code className="bg-slate-100 text-rose-600 px-1.5 py-0.5 rounded text-sm" {...props}>
                  {children}
                </code>
              )
            },
            pre: ({ children, ...props }) => (
              <pre className="bg-slate-900 text-slate-100 p-4 rounded-lg overflow-x-auto" {...props}>
                {children}
              </pre>
            ),
            blockquote: ({ children }) => (
              <blockquote className="border-l-4 border-emerald-500 pl-4 italic text-slate-600 bg-slate-50 py-2 pr-4 rounded-r-lg">
                {children}
              </blockquote>
            ),
            a: ({ href, children }) => (
              <a href={href} className="text-emerald-600 hover:text-emerald-700 underline" target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ),
            table: ({ children }) => (
              <div className="overflow-x-auto">
                <table className="min-w-full border-collapse border border-slate-300">
                  {children}
                </table>
              </div>
            ),
            th: ({ children }) => (
              <th className="border border-slate-300 px-4 py-2 bg-slate-100 text-left">
                {children}
              </th>
            ),
            td: ({ children }) => (
              <td className="border border-slate-300 px-4 py-2">
                {children}
              </td>
            ),
          }}
        >
          {content || '# 开始编辑\n\n在左侧开始输入你的 Markdown 内容...'}
        </ReactMarkdown>
      </article>
    </div>
  )
}
