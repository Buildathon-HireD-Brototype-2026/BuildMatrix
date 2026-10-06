import { useState } from 'react';
import type { z } from 'zod';

export function useZodForm<T extends Record<string, string>>(schema: z.ZodType<T>, initialValues: T) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<Partial<Record<keyof T, string>>>({});

  function setField<K extends keyof T>(name: K, value: T[K]) {
    setValues(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: undefined }));
  }

  function validate(form: HTMLFormElement): T | null {
    const result = schema.safeParse(values);
    if (result.success) { setErrors({}); return result.data; }
    const nextErrors: Partial<Record<keyof T, string>> = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0] as keyof T;
      if (field && !nextErrors[field]) nextErrors[field] = issue.message;
    }
    setErrors(nextErrors);
    requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    return null;
  }

  return { values, errors, setField, validate };
}
