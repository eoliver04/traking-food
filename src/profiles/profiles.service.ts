import { Injectable, NotFoundException } from '@nestjs/common';
import type { ProfileResponse } from './dto/profile-response.dto';
import type { UpdateProfileInput } from './dto/update-profile.dto';
import {
  ProfileRow,
  ProfilesRepository,
  ProfileUpdate,
} from './profiles.repository';

@Injectable()
export class ProfilesService {
  constructor(private readonly repository: ProfilesRepository) {}

  async get(userId: string): Promise<ProfileResponse> {
    return toResponse(await this.repository.findProfile(userId));
  }

  async update(
    userId: string,
    input: UpdateProfileInput,
  ): Promise<ProfileResponse> {
    const changes: ProfileUpdate = {
      ...(input.name !== undefined && { name: input.name }),
      ...(input.dailyCalorieGoal !== undefined && {
        daily_calorie_goal: input.dailyCalorieGoal,
      }),
      ...(input.proteinGoal !== undefined && {
        protein_goal: input.proteinGoal,
      }),
      ...(input.carbsGoal !== undefined && { carbs_goal: input.carbsGoal }),
      ...(input.fatGoal !== undefined && { fat_goal: input.fatGoal }),
      ...(input.timezone !== undefined && { timezone: input.timezone }),
    };
    return toResponse(await this.repository.updateProfile(userId, changes));
  }
}

/** El perfil lo crea un trigger al registrarse: que falte es un 404. */
function toResponse(row: ProfileRow | null): ProfileResponse {
  if (!row) throw new NotFoundException('Profile not found');
  return {
    name: row.name,
    dailyCalorieGoal: row.daily_calorie_goal,
    proteinGoal: row.protein_goal,
    carbsGoal: row.carbs_goal,
    fatGoal: row.fat_goal,
    timezone: row.timezone,
  };
}
