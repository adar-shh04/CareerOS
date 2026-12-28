import { IsString, Matches, MaxLength } from 'class-validator';

export class ResumePdfDto {
  @IsString()
  @MaxLength(80_000, { message: 'This resume is too long to turn into a PDF.' })
  @Matches(/\\begin\s*\{document\}/, {
    message: 'This is not a complete LaTeX document.',
  })
  latexSource!: string;
}
