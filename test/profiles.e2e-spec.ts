import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ProfilesRepository } from 'src/profiles/profiles.repository';
import { E2E_USER_ID, FakeJwtAuthGuard } from './fake-jwt-auth.guard';
import { FakeProfilesRepository } from './fake-profiles.repository';

/** Tests e2e de /profiles/me con Supabase sustituido por un repositorio en memoria. */
describe('ProfilesController (e2e)', () => {
  let app: INestApplication<App>;
  let profiles: FakeProfilesRepository;

  beforeEach(async () => {
    profiles = new FakeProfilesRepository();
    profiles.seed(E2E_USER_ID, 'Ana');
    profiles.seed('otro-usuario', 'Luis');

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(JwtAuthGuard)
      .useClass(FakeJwtAuthGuard)
      .overrideProvider(ProfilesRepository)
      .useValue(profiles)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
  });

  it('GET devuelve el perfil del usuario autenticado', async () => {
    const res = await request(app.getHttpServer())
      .get('/profiles/me')
      .expect(200);

    expect(res.body).toEqual({
      name: 'Ana',
      dailyCalorieGoal: 2000,
      proteinGoal: 100,
      carbsGoal: 250,
      fatGoal: 65,
      timezone: 'Europe/Madrid',
    });
  });

  it('PATCH cambia solo los campos enviados y solo el perfil propio', async () => {
    const res = await request(app.getHttpServer())
      .patch('/profiles/me')
      .send({ dailyCalorieGoal: 1800, proteinGoal: 140 })
      .expect(200);

    expect(res.body).toMatchObject({
      name: 'Ana',
      dailyCalorieGoal: 1800,
      proteinGoal: 140,
      carbsGoal: 250,
    });
    expect(profiles.profiles.get('otro-usuario')?.daily_calorie_goal).toBe(
      2000,
    );

    const reread = await request(app.getHttpServer())
      .get('/profiles/me')
      .expect(200);
    expect(reread.body).toMatchObject({ dailyCalorieGoal: 1800 });
  });

  it.each([
    ['sin campos', {}],
    ['objetivo a cero', { dailyCalorieGoal: 0 }],
    ['objetivo decimal', { fatGoal: 60.5 }],
    ['nombre demasiado largo', { name: 'a'.repeat(41) }],
  ])('PATCH rechaza (400) %s y no cambia nada', async (_caso, body) => {
    await request(app.getHttpServer())
      .patch('/profiles/me')
      .send(body)
      .expect(400);

    expect(profiles.profiles.get(E2E_USER_ID)).toMatchObject({
      name: 'Ana',
      daily_calorie_goal: 2000,
      fat_goal: 65,
    });
  });

  it('devuelve 404 si el usuario no tiene perfil', async () => {
    await request(app.getHttpServer())
      .get('/profiles/me')
      .set('x-test-user', 'sin-perfil')
      .expect(404);
    await request(app.getHttpServer())
      .patch('/profiles/me')
      .set('x-test-user', 'sin-perfil')
      .send({ name: 'X' })
      .expect(404);
  });
});
