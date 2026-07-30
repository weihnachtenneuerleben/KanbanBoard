import { useEffect, useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import { CollaborationCaret } from '@tiptap/extension-collaboration-caret';
import { yUndoPluginKey } from '@tiptap/y-tiptap';
import { Bold, Italic, List } from 'lucide-react';
import type { CollabSession } from '../services/collab';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minRows?: number;
  // Live-Co-Editing: bindet den Editor an ein Y.Doc-Fragment statt an `value`
  collab?: {
    session: CollabSession;
    field: 'postText' | 'description';
    seedHtml: string;
    user: { name: string; color: string };
  };
}

// Wiederverwendbarer Rich-Text-Editor (Tiptap) im Look der bisherigen Textareas.
// Gibt HTML an onChange; ein leeres Dokument wird als '' gemeldet.
// Mit `collab` kommt der Inhalt aus dem geteilten Y.Doc (Sync bzw. Seeding),
// onChange feuert weiter — auch bei Remote-Änderungen (hält Modal-State aktuell).
export default function RichTextEditor({
  value,
  onChange,
  placeholder,
  minRows = 3,
  collab,
}: RichTextEditorProps) {
  const editor = useEditor({
    extensions: collab
      ? [
          // Yjs bringt eigene Undo-History mit — StarterKits UndoRedo muss aus
          StarterKit.configure({ undoRedo: false }),
          Collaboration.configure({ document: collab.session.doc, field: collab.field }),
          CollaborationCaret.configure({ provider: collab.session.provider, user: collab.user }),
        ]
      : [StarterKit],
    content: collab ? undefined : value,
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

  // Seeder befüllt das noch leere Fragment einmalig mit dem gespeicherten HTML
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || !editor || !collab?.session.isSeeder) return;
    seeded.current = true;
    if (collab.seedHtml && collab.session.doc.getXmlFragment(collab.field).length === 0) {
      editor.commands.setContent(collab.seedHtml);
      // Der Seed darf NICHT auf dem Yjs-Undo-Stack liegen — sonst leert Ctrl+Z
      // des Seeders das komplette Feld (für alle, Autosave persistiert es).
      yUndoPluginKey.getState(editor.state)?.undoManager?.clear();
    }
  }, [editor, collab]);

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
