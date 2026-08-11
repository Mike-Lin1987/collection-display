import { z } from "zod";

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .optional()
  .nullable();

const decimalPrice = z
  .string()
  .trim()
  .regex(/^(?:0|[1-9]\d*)(?:\.\d+)?$/, "價格必須是大於或等於 0 的十進位數字。")
  .optional()
  .nullable();

export const categorySchema = z.object({
  slug: z.string().trim().min(1),
  name: z.string().trim().min(1),
  description: optionalText,
  coverImageUrl: optionalText,
  sortOrder: z.coerce.number().int().default(0),
});

export const itemSchema = z.object({
  categoryId: z.string().trim().min(1),
  name: z.string().trim().min(1),
  brand: optionalText,
  series: optionalText,
  modelNo: optionalText,
  year: z.coerce.number().int().min(0).max(3000).optional().nullable(),
  description: optionalText,
  mainImageUrl: optionalText,
  imageHash: optionalText,
  purchaseDate: optionalText,
  purchaseLocation: optionalText,
  price: decimalPrice,
  currency: optionalText.default("TWD"),
  status: z.string().trim().min(1).default("全新"),
  quantity: z.coerce.number().int().min(1).default(1),
  isDuplicate: z.coerce.boolean().default(false),
  duplicateOfItemId: optionalText,
  pendingDetails: z.coerce.boolean().default(false),
  recognitionStatus: z
    .enum(["not_requested", "recognized", "failed"])
    .default("not_requested"),
  recognitionConfidence: z.coerce.number().min(0).max(1).optional().nullable(),
  duplicateReviewStatus: z
    .enum(["not_required", "pending", "separate", "linked"])
    .default("not_required"),
  intakeKey: z.string().trim().min(16).max(120).optional().nullable(),
  tags: z.array(z.string().trim().min(1)).default([]),
  images: z
    .array(
      z.object({
        imageUrl: z.string().trim().min(1),
        imageHash: optionalText,
        sortOrder: z.coerce.number().int().default(0),
      }),
    )
    .default([]),
});

export const duplicateCheckSchema = z.object({
  uploadedImageUrl: optionalText,
  inputName: optionalText,
  categoryId: optionalText,
  brand: optionalText,
  series: optionalText,
  modelNo: optionalText,
  year: z.coerce.number().int().optional().nullable(),
  imageHash: optionalText,
  tags: z.array(z.string()).default([]),
});

export const settingsSchema = z.object({
  tags: z.array(z.string()).default([]),
  brands: z.array(z.string()).default([]),
  statuses: z.array(z.string()).default(["全新", "良好", "展示中", "已收納"]),
});

export type ItemInput = z.infer<typeof itemSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
export type DuplicateCheckInput = z.infer<typeof duplicateCheckSchema>;
