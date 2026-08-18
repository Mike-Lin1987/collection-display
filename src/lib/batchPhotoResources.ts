export type BatchPhotoResources = {
  file?: File;
  previewUrl?: string;
};

export function releaseBatchPhotoPreview<T extends BatchPhotoResources>(
  photo: T,
  revokeObjectUrl: (url: string) => void = URL.revokeObjectURL,
): T {
  if (photo.previewUrl) revokeObjectUrl(photo.previewUrl);
  return { ...photo, previewUrl: undefined };
}

export function releaseBatchPhotoResources<T extends BatchPhotoResources>(
  photo: T,
  revokeObjectUrl: (url: string) => void = URL.revokeObjectURL,
): T {
  return {
    ...releaseBatchPhotoPreview(photo, revokeObjectUrl),
    file: undefined,
  };
}
