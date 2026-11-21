import { Body, Controller, Get, Patch } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { AuthUser } from 'src/auth/auth.types';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { ProfileResponse } from './dto/profile-response.dto';
import { parseUpdateProfile } from './dto/update-profile.dto';
import { ProfilesService } from './profiles.service';

/** La app lee el perfil al abrir cada pantalla: más margen que el límite global. */
const READ_THROTTLE = { default: { limit: 60, ttl: 60_000 } };

@Controller('profiles')
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  /** Perfil del usuario autenticado. */
  @Get('me')
  @Throttle(READ_THROTTLE)
  get(@CurrentUser() user: AuthUser): Promise<ProfileResponse> {
    return this.profilesService.get(user.id);
  }

  /** Cambia nombre y/u objetivos diarios; solo los campos enviados. */
  @Patch('me')
  update(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
  ): Promise<ProfileResponse> {
    return this.profilesService.update(user.id, parseUpdateProfile(body));
  }
}
