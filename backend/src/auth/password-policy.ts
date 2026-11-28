import { z } from "zod";

export const passwordSchema = z
  .string()
  .min(8, "Kata sandi harus terdiri dari minimal 8 karakter.")
  .max(128)
  .regex(/[A-Za-z]/, "Kata sandi harus mengandung minimal satu huruf.")
  .regex(/\d/, "Kata sandi harus mengandung minimal satu angka.");
