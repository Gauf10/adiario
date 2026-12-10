import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import ImageExt from '@tiptap/extension-image'
import LinkExt from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import { Mark, Extension, mergeAttributes } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { Node as PMNode } from '@tiptap/pm/model'
import { useCallback, useEffect, forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { findAllIndices } from '../../utils/search'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    quote: {
      toggleQuote: () => ReturnType
    }
  }
}

const QuoteMark = Mark.create({
  name: 'quote',
  exitable: true,
  inclusive: true,
  parseHTML() {
    return [{ tag: 'em.quote' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['em', mergeAttributes(HTMLAttributes, { class: 'quote' })]
  },
  addCommands() {
    return {
      toggleQuote:
        () =>
        ({ commands }) =>
          commands.toggleMark('quote'),
    }
  },
  addKeyboardShortcuts() {
    return {
      'Mod-Shift-q': () => this.editor.commands.toggleQuote(),
    }
  },
})

interface SearchState {
  query: string
  active: number
  ranges: { from: number; to: number }[]
}

const searchKey = new PluginKey<SearchState>('searchHighlight')

function collectSearchRanges(doc: PMNode, query: string) {
  const ranges: { from: number; to: number }[] = []
  const q = query.trim()
  if (!q) return ranges
  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return
    for (const i of findAllIndices(node.text, q)) {
      ranges.push({ from: pos + i, to: pos + i + q.length })
    }
  })
  return ranges
}

const SearchHighlight = Extension.create({
  name: 'searchHighlight',
  addProseMirrorPlugins() {
    return [
      new Plugin<SearchState>({
        key: searchKey,
        state: {
          init: () => ({ query: '', active: 0, ranges: [] }),
          apply(tr, prev) {
            const meta = tr.getMeta(searchKey) as Partial<SearchState> | undefined
            if (!meta && !tr.docChanged) return prev
            const query = meta?.query ?? prev.query
            const active = meta?.active ?? prev.active
            const ranges =
              meta?.query !== undefined || tr.docChanged
                ? collectSearchRanges(tr.doc, query)
                : prev.ranges
            return { query, active, ranges }
          },
        },
        props: {
          decorations(state) {
            const s = searchKey.getState(state)
            if (!s || s.ranges.length === 0) return null
            return DecorationSet.create(
              state.doc,
              s.ranges.map((r, i) =>
                Decoration.inline(r.from, r.to, {
                  class: i === s.active ? 'search-hit search-hit--active' : 'search-hit',
                })
              )
            )
          },
        },
      }),
    ]
  },
})

interface RichEditorProps {
  content: string
  onChange: (html: string) => void
  placeholder?: string
  onPhotoUpload: (files: FileList) => void
  onPasteImage?: (file: File) => void
  uploadingPhoto: boolean
  noToolbar?: boolean
  searchQuery?: string
  searchIndex?: number
  onSearchCount?: (count: number) => void
  searchOpen?: boolean
  onToggleSearch?: () => void
}

export interface RichEditorHandle {
  insertHtml: (html: string) => void
  insertText: (text: string) => void
  editor: import('@tiptap/core').Editor | null
}

const RichEditor = forwardRef<RichEditorHandle, RichEditorProps>(
  ({ content, onChange, placeholder, onPhotoUpload, onPasteImage, uploadingPhoto, noToolbar = false, searchQuery = '', searchIndex = 0, onSearchCount, searchOpen = false, onToggleSearch }, ref) => {
    const [vvHeight, setVvHeight] = useState(0)
    const [focused, setFocused] = useState(false)
    const [, setRenderTick] = useState(0)
    const photoInputRef = useRef<HTMLInputElement>(null)
    const lastEmittedHtml = useRef<string | null>(null)
    const editor = useEditor({
      extensions: [
        StarterKit.configure({
          heading: { levels: [1, 2, 3] },
          link: false,
        }),
        TextAlign.configure({ types: ['heading', 'paragraph'] }),
        ImageExt,
        LinkExt.configure({ openOnClick: false }),
        Placeholder.configure({ placeholder: placeholder || '¿Qué pasó hoy?' }),
        QuoteMark,
        SearchHighlight,
      ],
      editorProps: {
        attributes: {
          spellcheck: 'true',
          autocorrect: 'on',
          autocapitalize: 'sentences',
        },
        handleKeyDown: (_, event) => {
          if (event.key === 'Tab') {
            event.preventDefault()
            const editorEl = (event.target as HTMLElement)?.closest('.rich-editor')
            const next = editorEl?.querySelector<HTMLElement>('.meals-section textarea, .reflection-prompts button')
            if (next) { next.focus(); return true }
            return true
          }
          return false
        },
        handlePaste: (_, event) => {
          const items = event.clipboardData?.items
          if (!items) return false
          // WhatsApp y otras apps traen la imagen en un ítem que no es el primero
          // (además de text/html con un <img src="blob:...">). Buscar en todos.
          for (let i = 0; i < items.length; i++) {
            const item = items[i]
            if (item.type.startsWith('image/')) {
              event.preventDefault()
              const file = item.getAsFile()
              if (file) onPasteImage?.(file)
              return true
            }
          }
          return false
        },
      },
      content,
      onUpdate: ({ editor }) => {
        const html = editor.getHTML()
        lastEmittedHtml.current = html
        onChange(html)
      },
    })

    const onSearchCountRef = useRef(onSearchCount)
    useEffect(() => {
      onSearchCountRef.current = onSearchCount
    }, [onSearchCount])

    useEffect(() => {
      if (!editor) return
      const bump = () => setRenderTick((n) => n + 1)
      const onFocus = () => setFocused(true)
      const onBlur = () => setFocused(false)
      const reportCount = () => {
        onSearchCountRef.current?.(searchKey.getState(editor.state)?.ranges.length ?? 0)
      }
      const onTransaction = () => {
        bump()
        reportCount()
      }
      editor.on('transaction', onTransaction)
      editor.on('selectionUpdate', bump)
      editor.on('focus', onFocus)
      editor.on('blur', onBlur)
      return () => {
        editor.off('transaction', onTransaction)
        editor.off('selectionUpdate', bump)
        editor.off('focus', onFocus)
        editor.off('blur', onBlur)
      }
    }, [editor])

    useEffect(() => {
      if (!editor) return
      editor.view.dispatch(
        editor.state.tr
          .setMeta(searchKey, { query: searchQuery, active: searchIndex })
          .setMeta('addToHistory', false)
      )
      requestAnimationFrame(() => {
        editor.view.dom.querySelector('.search-hit--active')?.scrollIntoView({ block: 'center' })
      })
    }, [searchQuery, searchIndex, editor])

    useEffect(() => {
      if (!editor) return
      // Si el contenido coincide con lo que el editor emitió, no hacer nada (evita resetear el cursor)
      if (content === lastEmittedHtml.current) return
      // Solo setContent si realmente cambió respecto a lo que se está mostrando
      if (content !== editor.getHTML()) {
        editor.commands.setContent(content, { emitUpdate: false })
        lastEmittedHtml.current = content
      }
    }, [content, editor])

    useEffect(() => {
      const vv = window.visualViewport
      if (!vv) return
      const update = () => setVvHeight(vv.height)
      vv.addEventListener('resize', update)
      vv.addEventListener('scroll', update)
      update()
      return () => {
        vv.removeEventListener('resize', update)
        vv.removeEventListener('scroll', update)
      }
    }, [])

    useImperativeHandle(ref, () => ({
      insertHtml(html: string) {
        editor?.chain().focus().insertContent(html).run()
      },
      insertText(text: string) {
        editor?.chain().focus().insertContent(text).run()
      },
      editor,
    }), [editor])

    const preventBlur = useCallback((e: React.MouseEvent) => e.preventDefault(), [])

    const toggleBold = useCallback(() => editor?.chain().focus().toggleBold().run(), [editor])
    const toggleItalic = useCallback(() => editor?.chain().focus().toggleItalic().run(), [editor])
    const toggleBulletList = useCallback(() => editor?.chain().focus().toggleBulletList().run(), [editor])
    const toggleOrderedList = useCallback(() => editor?.chain().focus().toggleOrderedList().run(), [editor])
    const undo = useCallback(() => editor?.chain().focus().undo().run(), [editor])
    const redo = useCallback(() => editor?.chain().focus().redo().run(), [editor])

    const toggleQuote = useCallback(() => {
      editor?.chain().focus().toggleQuote().setTextAlign('left').run()
    }, [editor])

    const setAlign = useCallback(
      (align: 'left' | 'center' | 'right' | 'justify') => {
        editor?.chain().focus().setTextAlign(align).run()
      },
      [editor]
    )

    const addLink = useCallback(() => {
      const url = window.prompt('URL del enlace:')
      if (url) {
        editor?.chain().focus().setLink({ href: url }).run()
      }
    }, [editor])

    const addPhoto = useCallback(() => {
      photoInputRef.current?.click()
    }, [])

    if (!editor) return null

    const toolbar = (
      <div
        className={`rich-editor-toolbar${focused ? ' rich-editor-toolbar--active' : ''}`}
        style={{ ['--kb-vvh' as string]: `${vvHeight}px` }}
      >
        <div className="toolbar-group">
          <button type="button" className="toolbar-btn" onMouseDown={preventBlur} onClick={undo} title="Deshacer">
            ↶
          </button>
          <button type="button" className="toolbar-btn" onMouseDown={preventBlur} onClick={redo} title="Rehacer">
            ↷
          </button>
        </div>
        <div className="toolbar-group">
          <button type="button" className="toolbar-btn" onMouseDown={preventBlur} onClick={toggleBold} title="Negrita" data-active={editor.isActive('bold')}>
            <strong>B</strong>
          </button>
          <button type="button" className="toolbar-btn" onMouseDown={preventBlur} onClick={toggleItalic} title="Cursiva" data-active={editor.isActive('italic')}>
            <em>I</em>
          </button>
          <button type="button" className="toolbar-btn" onMouseDown={preventBlur} onClick={toggleQuote} title="Cita (cursiva, menor, fuera del conteo)" data-active={editor.isActive('quote')}>
            <em>”</em>
          </button>
        </div>
        <div className="toolbar-group">
          <button type="button" className="toolbar-btn" onMouseDown={preventBlur} onClick={toggleBulletList} title="Lista" data-active={editor.isActive('bulletList')}>
            •
          </button>
          <button type="button" className="toolbar-btn" onMouseDown={preventBlur} onClick={toggleOrderedList} title="Lista numerada" data-active={editor.isActive('orderedList')}>
            1.
          </button>
        </div>
        <div className="toolbar-group">
          <button type="button" className="toolbar-btn" onMouseDown={preventBlur} onClick={() => setAlign('left')} title="Alinear izquierda" data-active={editor.isActive({ textAlign: 'left' })}>
            ≡
          </button>
          <button type="button" className="toolbar-btn" onMouseDown={preventBlur} onClick={() => setAlign('center')} title="Centrar" data-active={editor.isActive({ textAlign: 'center' })}>
            ⌂
          </button>
          <button type="button" className="toolbar-btn" onMouseDown={preventBlur} onClick={() => setAlign('right')} title="Alinear derecha" data-active={editor.isActive({ textAlign: 'right' })}>
            →
          </button>
          <button type="button" className="toolbar-btn" onMouseDown={preventBlur} onClick={() => setAlign('justify')} title="Justificar" data-active={editor.isActive({ textAlign: 'justify' })}>
            ↔
          </button>
        </div>
        <div className="toolbar-group">
          <button type="button" className="toolbar-btn" onMouseDown={preventBlur} onClick={addLink} title="Enlace" data-active={editor.isActive('link')}>
            🔗
          </button>
          <button type="button" className="toolbar-btn" onMouseDown={preventBlur} onClick={addPhoto} title="Insertar foto" disabled={uploadingPhoto}>
            📷
          </button>
          {onToggleSearch && (
            <button type="button" className="toolbar-btn" onMouseDown={preventBlur} onClick={onToggleSearch} title="Buscar en este día" data-active={searchOpen}>
              🔍
            </button>
          )}
        </div>
      </div>
    )

    return (
      <div className={`rich-editor${focused ? ' rich-editor--editing' : ''}`}>
        {!noToolbar && toolbar}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          className="file-input-hidden"
          onChange={(e) => {
            if (e.target.files?.length) onPhotoUpload(e.target.files)
            e.target.value = ''
          }}
        />
        <EditorContent editor={editor} className="rich-editor-content" />
      </div>
    )
  }
)

RichEditor.displayName = 'RichEditor'
export default RichEditor
