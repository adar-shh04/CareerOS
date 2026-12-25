import type {
  JobSearchCountry,
  JobSearchLevel,
  JobSearchRemote,
  JobSourceKey,
} from '@repo/types';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

import { JOB_SOURCE_KEYS } from '../byok/byok.dto';
import { COUNTRY_CODES } from './places';

/** Trimmed, no blanks, no repeats. */
const TidyList = () =>
  Transform(({ value }: { value: unknown }) =>
    Array.isArray(value)
      ? [
          ...new Map(
            value
              .map((item) => String(item).trim())
              .filter(Boolean)
              .map((item) => [item.toLowerCase(), item]),
          ).values(),
        ]
      : value,
  );

class CountryDto implements JobSearchCountry {
  @IsIn(COUNTRY_CODES, { message: 'Choose countries from the list.' })
  code!: string;

  @IsBoolean()
  needsVisa!: boolean;
}

export class JobSearchSetupDto {
  @IsIn(COUNTRY_CODES, { message: 'Choose the country you live in.' })
  homeCountry!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  homeCity?: string | null;

  @IsArray()
  @ArrayMinSize(1, { message: 'Choose at least one country to work in.' })
  @ArrayMaxSize(5, { message: 'Choose up to 5 countries.' })
  @ValidateNested({ each: true })
  @Type(() => CountryDto)
  countries!: CountryDto[];

  @TidyList()
  @IsArray()
  @ArrayMaxSize(5, { message: 'Add up to 5 cities.' })
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  cities!: string[];

  @IsIn(['yes', 'only', 'no'], { message: 'Say whether you want remote work.' })
  remote!: JobSearchRemote;

  @TidyList()
  @IsArray()
  @ArrayMinSize(1, { message: 'Add at least one job title.' })
  @ArrayMaxSize(5, { message: 'Add up to 5 job titles.' })
  @Length(2, 80, { each: true, message: 'Job titles need 2 to 80 letters.' })
  roles!: string[];

  @IsIn(['entry', 'mid', 'senior', 'lead', 'executive'], {
    message: 'Choose your experience level.',
  })
  level!: JobSearchLevel;

  @IsOptional()
  @IsBoolean()
  automatic?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1000)
  monthlyLimitUsd?: number;
}

export class JobSourceKeyDto {
  @IsIn(JOB_SOURCE_KEYS)
  provider!: JobSourceKey;

  @IsString()
  @MinLength(8, { message: 'That key looks too short.' })
  @MaxLength(300)
  key!: string;
}
