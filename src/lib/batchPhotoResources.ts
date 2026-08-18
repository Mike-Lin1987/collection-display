export type BatchPhotoResources = {
  file?: File;
  previewUrl?: string;
};

export function clearBatchPhotoPreview<T extends BatchPhotoResources>(photo: T): T {
  return { ...photo, previewUrl: undefined };
}

export function clearBatchPhotoResources<T extends BatchPhotoResources>(photo: T): T {
  return {
    ...clearBatchPhotoPreview(photo),
    file: undefined,
  };
}

export function trackBatchPhotoPreview(
  previews: Map<string, string>,
  photoId: string,
  previewUrl: string,
  revokeObjectUrl: (url: string) => void = URL.revokeObjectURL,
): void {
  const previous = previews.get(photoId);
  if (previous && previous !== previewUrl) revokeObjectUrl(previous);
  previews.set(photoId, previewUrl);
}

export function releaseTrackedBatchPhotoPreview(
  previews: Map<string, string>,
  photoId: string,
  revokeObjectUrl: (url: string) => void = URL.revokeObjectURL,
): void {
  const previewUrl = previews.get(photoId);
  if (!previewUrl) return;
  revokeObjectUrl(previewUrl);
  previews.delete(photoId);
}

export function releaseTrackedBatchPhotoResources(
  files: Map<string, File>,
  previews: Map<string, string>,
  photoId: string,
  revokeObjectUrl: (url: string) => void = URL.revokeObjectURL,
): void {
  releaseTrackedBatchPhotoPreview(previews, photoId, revokeObjectUrl);
  files.delete(photoId);
}

export function releaseAllTrackedBatchPhotoPreviews(
  previews: Map<string, string>,
  revokeObjectUrl: (url: string) => void = URL.revokeObjectURL,
): void {
  previews.forEach((previewUrl) => revokeObjectUrl(previewUrl));
  previews.clear();
}
