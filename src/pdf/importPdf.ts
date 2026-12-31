import {
  AssetRecordType,
  Box,
  createShapeId,
  type Editor,
  type TLFilesExternalContent,
  type TLImageAsset,
  type TLShapePartial,
  type TLImageShape,
  type TLPageId,
} from 'tldraw';
import type { Feedback } from '../file/fileOps';
import { documentGeneration } from '../file/fileState';
import { layoutPages } from './layout';
import { PdfTooLargeError, renderPdf } from './renderPdf';

export type PdfFeedback = Feedback & {
  progress: (msg: string) => void;
  clearProgress: () => void;
};

export function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

export function pickPdf(editor: Editor): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/pdf,.pdf';
  input.onchange = () => {
    const files = Array.from(input.files ?? []);
    if (files.length) editor.putExternalContent({ type: 'files', files });
  };
  input.click();
}

/** Routes PDFs to the importer and leaves every other file to tldraw. */
export function registerPdfImport(editor: Editor, feedback: PdfFeedback): void {
  // tldraw registers its own handler before onMount but marks this map internal.
  const { externalContentHandlers } = editor as unknown as {
    externalContentHandlers: { files?: (content: TLFilesExternalContent) => unknown };
  };
  const handleOtherFiles = externalContentHandlers.files;
  let queue = Promise.resolve();

  editor.registerExternalContentHandler('files', async (content) => {
    const pdfs = content.files.filter(isPdf);
    const others = content.files.filter((file) => !isPdf(file));
    if (others.length) await handleOtherFiles?.({ ...content, files: others });
    // One at a time, all going to the page that was open when they were added.
    const target = { pageId: editor.getCurrentPageId(), generation: documentGeneration.get() };
    for (const pdf of pdfs) {
      queue = queue.then(() => importPdf(editor, pdf, target, feedback));
    }
    await queue;
  });
}

type ImportTarget = { pageId: TLPageId; generation: number };

/** Adds each page as a locked image, so it can be drawn on without moving. */
export async function importPdf(
  editor: Editor,
  file: File,
  target: ImportTarget,
  feedback: PdfFeedback,
): Promise<void> {
  try {
    const pages = await renderPdf(file, (page, total) =>
      feedback.progress(`Importing ${file.name}: page ${page} of ${total}`),
    );
    if (editor.isDisposed) return;
    const targetIsGone =
      documentGeneration.get() !== target.generation || !editor.getPage(target.pageId);
    if (targetIsGone) {
      feedback.error(`Import cancelled: the drawing ${file.name} was added to is no longer open`);
      return;
    }
    if (editor.getCurrentPageId() !== target.pageId) editor.setCurrentPage(target.pageId);

    const rects = layoutPages(
      pages,
      editor.getCurrentPageBounds() ?? null,
      editor.getViewportPageBounds().center,
    );

    const assets: TLImageAsset[] = [];
    const shapes: TLShapePartial<TLImageShape>[] = [];
    pages.forEach((page, i) => {
      const name = `${file.name} - page ${i + 1}`;
      const assetId = AssetRecordType.createId();
      assets.push({
        id: assetId,
        typeName: 'asset',
        type: 'image',
        meta: {},
        props: {
          name,
          src: page.src,
          w: page.pixelWidth,
          h: page.pixelHeight,
          mimeType: 'image/jpeg',
          isAnimated: false,
        },
      });
      const { x, y, w, h } = rects[i];
      shapes.push({
        id: createShapeId(),
        type: 'image',
        // Otherwise pages pick up the focused group and the pen's opacity.
        parentId: target.pageId,
        opacity: 1,
        x,
        y,
        isLocked: true,
        props: { assetId, w, h, altText: name },
      });
    });

    if (!editor.canCreateShapes(shapes)) {
      feedback.error(`There isn't room on this page for ${file.name}`);
      return;
    }

    editor.markHistoryStoppingPoint('import pdf');
    editor.run(
      () => {
        // createAssets() skips history, which would leave the images behind after undo.
        editor.store.put(assets);
        editor.createShapes(shapes);
        editor.sendToBack(shapes.map((shape) => shape.id!));
      },
      { ignoreShapeLock: true },
    );

    const first = rects[0];
    editor.zoomToBounds(new Box(first.x, first.y, first.w, first.h), {
      targetZoom: 1,
      animation: { duration: 200 },
    });
    // Go straight to the pen, since drawing on the PDF is the point.
    editor.setCurrentTool('draw');
    feedback.success(`Imported ${file.name}`);
  } catch (error) {
    console.error('Error importing PDF:', error);
    feedback.error(describeError(file.name, error));
  } finally {
    feedback.clearProgress();
  }
}

export function describeError(name: string, error: unknown): string {
  if (error instanceof PdfTooLargeError) {
    return `${name} is too large to import. Try splitting it into smaller files.`;
  }
  if (error instanceof Error && error.name === 'PasswordException') {
    return `${name} is password protected. Remove the password and try again.`;
  }
  return `Couldn't import ${name}`;
}
