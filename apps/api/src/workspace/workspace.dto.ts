import type { ImportedResume, JobSearchLevel } from '@repo/types';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CompleteOnboardingDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  headline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  targetRole!: string;

  @IsOptional()
  @IsIn(['entry', 'mid', 'senior', 'lead', 'executive'])
  experienceLevel?: JobSearchLevel;

  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  skills!: string[];

  /** Checked field by field in `cleanImport`. */
  @IsOptional()
  @IsObject()
  profile?: ImportedResume;
}
