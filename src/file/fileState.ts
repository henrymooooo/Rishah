import { atom } from 'tldraw';

export const currentFilePath = atom<string | null>('currentFilePath', null);

/** Goes up each time a file is opened, so slow work can tell the drawing was replaced. */
export const documentGeneration = atom<number>('documentGeneration', 0);

export const savedSnapshot = atom<string | null>('savedSnapshot', null);
