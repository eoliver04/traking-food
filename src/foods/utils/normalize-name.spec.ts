import { displayName, normalizeName } from './normalize-name';

describe('normalizeName', () => {
  it('unifica mayúsculas, acentos, signos y espacios', () => {
    expect(normalizeName('  Plátano,  MADURO ')).toBe('platano maduro');
  });

  it('no reordena las palabras', () => {
    expect(normalizeName('leche de avena')).toBe('leche de avena');
  });

  it('devuelve vacío si no queda nada', () => {
    expect(normalizeName(' ¿? ')).toBe('');
  });
});

describe('displayName', () => {
  it('pone la primera letra en mayúscula', () => {
    expect(displayName('plátano')).toBe('Plátano');
  });
});
