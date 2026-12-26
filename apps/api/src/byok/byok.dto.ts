import { IsIn, IsString, MinLength } from 'class-validator';

export const BYOK_PROVIDERS = [
  'openai',
  'anthropic',
  'google',
  'mistral',
] as const;
export type ByokProvider = (typeof BYOK_PROVIDERS)[number];

/** Keys for finding jobs. Kept apart so having one never looks like having AI. */
export const JOB_SOURCE_KEYS = ['apify', 'adzuna'] as const;
export type StoredKey = ByokProvider | (typeof JOB_SOURCE_KEYS)[number];

export class StoreByokCredentialDto {
  @IsIn(BYOK_PROVIDERS)
  provider!: ByokProvider;

  @IsString()
  @MinLength(8)
  apiKey!: string;
}
