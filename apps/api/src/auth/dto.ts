import { ApiProperty } from "@nestjs/swagger";
import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from "class-validator";

export class RegisterDto {
  @ApiProperty({ example: "Мирлан" }) @IsString() @MinLength(2) @MaxLength(120) name: string;
  @ApiProperty({ example: "mirlan@example.com" }) @IsEmail() email: string;
  @ApiProperty({ example: "strongpass123" }) @IsString() @MinLength(8) @MaxLength(100) password: string;
  @ApiPropertyOptional({ enum: ["ky", "ru", "en"] }) @IsOptional() @IsIn(["ky", "ru", "en"]) lang?: "ky" | "ru" | "en";
}

export class LoginDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiProperty() @IsString() @MinLength(1) password: string;
}

export class UpdateMeDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 100 }) @IsOptional() @IsInt() @Min(1) @Max(100) weeklyGoal?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() remindDaily?: boolean;
  @ApiPropertyOptional({ enum: ["ky", "ru", "en"] }) @IsOptional() @IsIn(["ky", "ru", "en"]) lang?: "ky" | "ru" | "en";
}
