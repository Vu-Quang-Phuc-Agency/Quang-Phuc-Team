/** File name for a downloaded Kho tư liệu photo. The real name is admin-only, so it is never used. */
export function materialDownloadName(materialFileId: string): string {
  return `tu-lieu-9x16-${materialFileId.slice(0, 8)}.jpg`;
}
