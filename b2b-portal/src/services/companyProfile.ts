import { z } from 'zod';
import { api } from './api';
import { profileSchema } from '../features/profile/profile.schema';
import type { CompanyUser } from '../types/auth';
import type { CompanyProfile, ProfileValues } from '../types/companyProfile';

const optionalText = z.string().nullish().transform((value) => value ?? null);
const responseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    id: z.number().int().positive(),
    name: z.string().trim().min(1),
    contact_name: optionalText,
    phone: optionalText,
    email: optionalText,
    address: optionalText,
    status: optionalText,
  }).nullable(),
});

export function canAccessCompanyProfile(user?: CompanyUser | null): user is CompanyUser & { company_id: number } {
  return user?.role === 'partner' && Number.isSafeInteger(user.company_id) && Number(user.company_id) > 0;
}

function requireCompanyId(user: CompanyUser): number {
  if (!canAccessCompanyProfile(user)) {
    throw new Error('Sign in with a company account linked to a company to access this profile.');
  }
  return user.company_id;
}

function readProfile(response: unknown, companyId: number): CompanyProfile | null {
  const parsed = responseSchema.safeParse(response);
  if (!parsed.success) {
    throw new Error('The company profile response was invalid. Please try again.');
  }
  const profile = parsed.data.data;
  if (profile && profile.id !== companyId) {
    throw new Error('The returned profile does not belong to your company. Please sign in again.');
  }
  return profile;
}

export const companyProfileService = {
  async get(user: CompanyUser, signal?: AbortSignal): Promise<CompanyProfile | null> {
    const companyId = requireCompanyId(user);
    const { data } = await api.get<unknown>('/company/profile', { signal });
    return readProfile(data, companyId);
  },

  async update(user: CompanyUser, values: ProfileValues, current: CompanyProfile): Promise<CompanyProfile> {
    const companyId = requireCompanyId(user);
    if (current.id !== companyId) {
      throw new Error('You can only update your own company profile. Please sign in again.');
    }
    const validated = profileSchema(current).parse(values);
    const changes: Partial<ProfileValues> = {};
    // Only these fields are persisted by the existing company profile endpoint.
    for (const field of ['name', 'contact_name', 'phone', 'address'] as const) {
      if (validated[field] !== (current[field] ?? '')) changes[field] = validated[field];
    }
    if (Object.keys(changes).length === 0) return current;
    const { data } = await api.patch<unknown>('/company/profile', changes);
    const profile = readProfile(data, companyId);
    if (!profile) throw new Error('The updated company profile was missing. Please reload your profile.');
    return profile;
  },
};
