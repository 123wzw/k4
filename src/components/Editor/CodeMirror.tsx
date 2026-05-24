import { useEffect, useRef } from 'react'
import { EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLineGutter, highlightSpecialChars, drawSelection, dropCursor, rectangularSelection, crosshairCursor, highlightActiveLine } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { oneDark } from '@codemirror/theme-one-dark'
import { syntaxHighlighting, defaultHighlightStyle } from '@codemirror/language'
import { yCollab } from 'y-codemirror.next'
import { getYjsStore } from '@/store/yjs'

interface CodeMirrorEditorProps {
  className?: string
}

export function CodeMirrorEditor({ className }: CodeMirrorEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)

  useEffect(() => {
    if (!editorRef.current) return

    const store = getYjsStore()
    if (!store) return

    const state = EditorState.create({
      doc: store.text.toString(),
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightSpecialChars(),
        history(),
        drawSelection(),
        dropCursor(),
        EditorState.allowMultipleSelections.of(true),
        rectangularSelection(),
        crosshairCursor(),
        highlightActiveLine(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        markdown({ base: markdownLanguage }),
        oneDark,
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        yCollab(store.text, store.awareness),
        EditorView.lineWrapping,
        EditorView.theme({
          '&': {
            height: '100%',
            fontSize: '14px',
          },
          '.cm-scroller': {
            fontFamily: 'JetBrains Mono, Consolas, monospace',
            overflow: 'auto',
          },
          '.cm-content': {
            padding: '16px',
            minHeight: '100%',
          },
          '.cm-gutters': {
            background: '#1e2432',
            borderRight: '1px solid #2d3748',
          },
          '.cm-lineNumbers': {
            color: '#4a5568',
            minWidth: '50px',
          },
          '.cm-activeLineGutter': {
            background: '#2d3748',
          },
          '.cm-cursor': {
            borderLeftColor: '#10b981',
            borderLeftWidth: '2px',
          },
          '.cm-selectionBackground': {
            background: 'rgba(16, 185, 129, 0.3) !important',
          },
          '.cm-focused .cm-selectionBackground': {
            background: 'rgba(16, 185, 129, 0.3) !important',
          },
        }),
        EditorView.updateListener.of((update) => {
          if (update.selectionSet && update.view.hasFocus) {
            const store = getYjsStore()
            if (store) {
              const mainSelection = update.view.state.selection.main
              store.awareness.setLocalStateField('cursor', {
                anchor: mainSelection.anchor,
                head: mainSelection.head,
              })
            }
          }
        }),
      ],
    })

    const view = new EditorView({
      state,
      parent: editorRef.current,
    })

    viewRef.current = view

    return () => {
      view.destroy()
      viewRef.current = null
    }
  }, [])

  return (
    <div 
      ref={editorRef} 
      className={`h-full w-full overflow-hidden ${className || ''}`}
    />
  )
}
