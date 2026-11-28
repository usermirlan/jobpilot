import { Body, Controller, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AuthUser, CurrentUser } from "../common/current-user";
import { AuthService } from "./auth.service";
import { LoginDto, RegisterDto, UpdateMeDto } from "./dto";
import { JwtGuard } from "./jwt.guard";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("register")
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post("login")
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Get("me")
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  me(@CurrentUser() u: AuthUser) {
    return this.auth.me(u.id);
  }

  @Patch("me")
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  update(@CurrentUser() u: AuthUser, @Body() dto: UpdateMeDto) {
    return this.auth.update(u.id, dto);
  }
}
