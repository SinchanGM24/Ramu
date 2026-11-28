import { z } from "zod";

const optionalInteger = (minimum: number, maximum: number) =>
  z.preprocess(
    (value) => value === "" || value === undefined ? undefined : value,
    z.coerce.number().int().min(minimum).max(maximum).optional(),
  );

export const periodFilterSchema = z.object({
  month: optionalInteger(1, 12),
  year: optionalInteger(1900, 2100),
});
