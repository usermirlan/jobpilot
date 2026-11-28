import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { IsDateString, IsIn, IsOptional, IsString, IsUrl, MaxLength, MinLength } from "class-validator";
import { STAGES, type Stage } from "../db/schema";

export class CreateApplicationDto {
  @ApiProperty({ example: "TengriTech" }) @IsString() @MinLength(1) @MaxLength(160) company: string;
  @ApiProperty({ example: "Python / FastAPI Developer" }) @IsString() @MinLength(1) @MaxLength(200) role: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) location?: string;
  @ApiPropertyOptional({ example: "Remote" }) @IsOptional() @IsString() @MaxLength(40) mode?: string;
  @ApiPropertyOptional() @IsOptional() @IsUrl({ require_tld: false }) url?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) salary?: string;
  @ApiPropertyOptional({ description: "Full vacancy text" }) @IsOptional() @IsString() @MaxLength(20000) description?: string;
  @ApiPropertyOptional({ enum: STAGES }) @IsOptional() @IsIn(STAGES) stage?: Stage;
}

export class UpdateApplicationDto extends PartialType(CreateApplicationDto) {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(5000) notes?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() nextActionAt?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(160) nextActionLabel?: string | null;
}

export class LetterDto {
  @ApiProperty({ enum: ["ky", "ru", "en"] }) @IsIn(["ky", "ru", "en"]) lang: "ky" | "ru" | "en";
  @ApiPropertyOptional({ enum: ["formal", "friendly", "short"] }) @IsOptional() @IsIn(["formal", "friendly", "short"]) tone?: string;
}
