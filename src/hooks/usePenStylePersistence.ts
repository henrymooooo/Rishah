import { useEffect, useRef } from 'react';
import { DefaultDashStyle, useValue, type Editor, type TLDefaultDashStyle } from 'tldraw';
import { loadPenStyle, savePenStyle } from '../utils/settingsManager';

/** Remembers the chosen pen style between launches and when another file is opened. */
export function usePenStylePersistence(editor: Editor | null): void {
  const lastStyle = useRef<TLDefaultDashStyle | null>(null);

  // Undefined until a style is picked, and again after tldraw loads a file.
  const style = useValue(
    'penStyle',
    () =>
      editor?.getInstanceState().stylesForNextShape[DefaultDashStyle.id] as
        | TLDefaultDashStyle
        | undefined,
    [editor],
  );

  useEffect(() => {
    if (!editor) return;
    let cancelled = false;
    loadPenStyle().then((saved) => {
      // A style picked while settings were loading wins.
      if (cancelled || !saved || lastStyle.current) return;
      lastStyle.current = saved;
      editor.setStyleForNextShapes(DefaultDashStyle, saved);
    });
    return () => {
      cancelled = true;
    };
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    if (style === undefined) {
      if (lastStyle.current) editor.setStyleForNextShapes(DefaultDashStyle, lastStyle.current);
      return;
    }
    if (style === lastStyle.current) return;
    lastStyle.current = style;
    savePenStyle(style);
  }, [editor, style]);
}
