import "server-only";
import { getMaterialForEditor } from "./service";

/** Loads a material in the shape the admin editor form expects. */
export async function loadMaterialEditorInitial(id: string) {
  const { material, processedName } = await getMaterialForEditor(id);
  return {
    id: material.id,
    status: material.status,
    categoryId: material.categoryId,
    isPinned: material.isPinned,
    processedFileId: material.processedFileId,
    processedName,
    fitMode: material.fitMode,
    originalWidth: material.originalWidth,
    originalHeight: material.originalHeight,
    cropPosition: material.cropPosition,
    values: { title: material.title, description: material.description },
  };
}
