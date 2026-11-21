import { InternalServerErrorException } from '@nestjs/common';
import { ProfilesRepository } from './profiles.repository';

type Result = { data?: unknown; error: { message: string } | null };

const setup = (result: Result) => {
  const builder = {
    select: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    maybeSingle: jest.fn().mockResolvedValue(result),
  };
  const client = { from: jest.fn().mockReturnValue(builder) };
  return {
    repository: new ProfilesRepository(client as never),
    client,
    builder,
  };
};

const row = { id: 'user-1', name: 'Ana', daily_calorie_goal: 1800 };
const dbError = { message: 'connection refused' };

describe('ProfilesRepository', () => {
  it('findProfile busca por el id del usuario', async () => {
    const { repository, client, builder } = setup({ data: row, error: null });

    expect(await repository.findProfile('user-1')).toBe(row);
    expect(client.from).toHaveBeenCalledWith('profiles');
    expect(builder.eq).toHaveBeenCalledWith('id', 'user-1');
  });

  it('findProfile devuelve null si no hay perfil', async () => {
    const { repository } = setup({ data: null, error: null });

    expect(await repository.findProfile('user-1')).toBeNull();
  });

  it('updateProfile aplica los cambios solo al usuario y devuelve la fila', async () => {
    const { repository, builder } = setup({ data: row, error: null });
    const changes = { daily_calorie_goal: 1800 };

    expect(await repository.updateProfile('user-1', changes)).toBe(row);
    expect(builder.update).toHaveBeenCalledWith(changes);
    expect(builder.eq).toHaveBeenCalledWith('id', 'user-1');
  });

  it('lanza 500 si Supabase falla', async () => {
    const { repository } = setup({ data: null, error: dbError });

    await expect(repository.findProfile('user-1')).rejects.toThrow(
      InternalServerErrorException,
    );
    await expect(repository.updateProfile('user-1', {})).rejects.toThrow(
      /profiles\.updateProfile failed: connection refused/,
    );
  });
});
