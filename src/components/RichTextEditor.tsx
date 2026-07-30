import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Bold, Italic, List } from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minRows?: number;
}

// Wiederverwendbarer Rich-Text-Editor (Tiptap) im Look der bisherigen Textareas.
// Gibt HTML an onChange; ein leeres Dokument wird als '' gemeldet.
export default function RichTextEditor({
  value,
  onChange,
  placeholder,
  minRows = 3,
}: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value,
    // Tiptap v3 rendert per Default nicht bei jeder Transaktion neu —
    // hier nötig für Toolbar-Aktivzustände und Placeholder-Anzeige.
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        class: 'outline-none px-3 py-2',
        style: `min-height: ${minRows * 1.5}em`,
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? '' : e.getHTML()),
  });

  if (!editor) return null;

  const toolbarButton = (active: boolean) =>
    `p-1.5 rounded transition-colors ${
      active ? 'bg-gray-200 text-gray-900' : 'text-gray-500 hover:bg-gray-100'
    }`;

  return (
    <div className="border border-gray-300 rounded-lg focus-within:ring-2 focus-within:ring-blue-500 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:min-h-[1.5em]">
      <div className="flex gap-1 border-b border-gray-200 px-2 py-1">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={toolbarButton(editor.isActive('bold'))}
          title="Fett"
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={toolbarButton(editor.isActive('italic'))}
          title="Kursiv"
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={toolbarButton(editor.isActive('bulletList'))}
          title="Aufzählung"
        >
          <List className="w-4 h-4" />
        </button>
      </div>
      <div className="relative">
        {placeholder && editor.isEmpty && (
          <p className="pointer-events-none absolute left-3 top-2 text-gray-400">{placeholder}</p>
        )}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
