import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class ConnectGmailDto {
  @IsString()
  @MaxLength(2000)
  code!: string;

  @IsString()
  @MaxLength(500)
  state!: string;
}

export class GmailSettingsDto {
  @IsBoolean()
  useAi!: boolean;
}

export class ConfirmEmailDto {
  @IsOptional()
  @IsUUID()
  applicationId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  company?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  role?: string;
}
