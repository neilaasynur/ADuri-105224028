import { NextResponse } from "next/server";
import { z } from "zod";
import { skemaIdParam } from "@/lib/validasi-api";

interface ProblemOpsi {
  type?: string;
  detail: string;
  instance?: string;
  [key: string]: unknown;
}

/**
 * Helper Problem Details sesuai RFC 9457
 * Memakai Content-Type: application/problem+json
 */
export function problem(
  status: number,
  title: string,
  opsi: ProblemOpsi,
): NextResponse {
  const { type, detail, instance, ...ekstra } = opsi;
  const body = {
    type: type ?? `https://aduri.id/probs/${title.toLowerCase().replace(/\s+/g, "-")}`,
    title,
    status,
    detail,
    ...(instance !== undefined ? { instance } : {}),
    ...ekstra,
  };

  return new NextResponse(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/problem+json",
    },
  });
}

export const problemResponse = problem;

/**
 * Helper Problem Details 422 Unprocessable Entity dari hasil validasi Zod
 */
export function problemValidasi(
  error: z.ZodError,
  instance?: string,
  detail = "Data yang dikirim tidak lolos validasi.",
): NextResponse {
  const flattened = z.flattenError(error);
  return problem(422, "Unprocessable Entity", {
    type: "https://aduri.id/probs/validation-error",
    detail,
    errors: flattened.fieldErrors,
    ...(flattened.formErrors.length > 0 ? { formErrors: flattened.formErrors } : {}),
    instance,
  });
}

/**
 * Helper membaca body JSON dan mengembalikan Problem Details 400 jika JSON rusak/tidak valid
 */
export async function bacaJson(
  request: Request,
  instance?: string,
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; response: NextResponse }
> {
  try {
    const data: unknown = await request.json();
    if (typeof data !== "object" || data === null || Array.isArray(data)) {
      return {
        ok: false,
        response: problem(400, "Bad Request", {
          detail: "Body JSON harus berupa objek JSON yang valid.",
          instance,
        }),
      };
    }
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: problem(400, "Bad Request", {
        detail: "Body permintaan bukan JSON yang valid atau rusak.",
        instance,
      }),
    };
  }
}

/**
 * Helper membaca dan memvalidasi parameter rute `id` (integer positif)
 */
export async function bacaIdParam(
  params: Promise<{ id: string }> | { id: string },
  instance?: string,
): Promise<
  | { ok: true; id: number }
  | { ok: false; response: NextResponse }
> {
  const rawParams = await params;
  const hasil = skemaIdParam.safeParse(rawParams);
  if (!hasil.success) {
    return {
      ok: false,
      response: problem(400, "Bad Request", {
        detail: "Parameter id harus berupa bilangan bulat positif.",
        errors: z.flattenError(hasil.error).fieldErrors,
        instance,
      }),
    };
  }
  return { ok: true, id: hasil.data.id };
}
