import "server-only";
import { getGuideForEditor } from "./service";

/** Loads a guide in the shape the admin editor form expects. */
export async function loadGuideEditorInitial(id: string) {
  const { guide, thumbnailName, videoName } = await getGuideForEditor(id);
  return {
    id: guide.id,
    status: guide.status,
    thumbnailName,
    videoName,
    values: {
      title: guide.title,
      description: guide.description,
      thumbnailFileId: guide.thumbnailFileId,
      videoKind: guide.videoKind,
      videoFileId: guide.videoFileId,
      videoEmbedUrl: guide.videoEmbedUrl ?? undefined,
      isPinned: guide.isPinned,
      categoryId: guide.categoryId,
    },
  };
}
