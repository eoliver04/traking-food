import { BadRequestException } from '@nestjs/common';
import { parseUpdateProfile } from './update-profile.dto';

describe('parseUpdateProfile', () => {
  it('acepta todos los campos y recorta el nombre', () => {
    expect(
      parseUpdateProfile({
        name: '  Ana  ',
        dailyCalorieGoal: 1800,
        proteinGoal: 120,
        carbsGoal: 200,
        fatGoal: 60,
        timezone: 'Europe/Madrid',
      }),
    ).toEqual({
      name: 'Ana',
      dailyCalorieGoal: 1800,
      proteinGoal: 120,
      carbsGoal: 200,
      fatGoal: 60,
      timezone: 'Europe/Madrid',
    });
  });

  it('acepta un solo campo e ignora los desconocidos', () => {
    expect(parseUpdateProfile({ dailyCalorieGoal: 2500, id: 'otro' })).toEqual({
      dailyCalorieGoal: 2500,
    });
  });

  it('permite dejar el nombre vacío', () => {
    expect(parseUpdateProfile({ name: '' })).toEqual({ name: '' });
  });

  it.each([
    ['cuerpo que no es objeto', [], /JSON object/],
    ['sin ningún campo', {}, /At least one/],
    ['solo campos desconocidos', { id: 'x' }, /At least one/],
    ['nombre que no es texto', { name: 5 }, /name must be a string/],
    ['nombre demasiado largo', { name: 'a'.repeat(41) }, /at most 40/],
    ['objetivo a cero', { dailyCalorieGoal: 0 }, /dailyCalorieGoal/],
    ['objetivo decimal', { proteinGoal: 99.5 }, /proteinGoal/],
    ['objetivo en texto', { carbsGoal: '250' }, /carbsGoal/],
    ['objetivo desorbitado', { fatGoal: 5000 }, /fatGoal/],
    ['calorías desorbitadas', { dailyCalorieGoal: 50000 }, /dailyCalorieGoal/],
    ['zona horaria inválida', { timezone: 'Marte/Olimpo' }, /timezone/],
  ])('rechaza (400) %s', (_caso, body, message) => {
    expect(() => parseUpdateProfile(body)).toThrow(BadRequestException);
    expect(() => parseUpdateProfile(body)).toThrow(message);
  });
});
