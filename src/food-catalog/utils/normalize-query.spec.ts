import { normalizeQuery } from './normalize-query';

describe('normalizeQuery', () => {
  it.each([
    ['Avocado', 'avocado'],
    ['  avocado  ', 'avocado'],
    ['Avocado, raw', 'avocado raw'],
    ['egg   omelet', 'egg omelet'],
    ['Jalapeño', 'jalapeno'],
    ['bread (whole-wheat)', 'bread wheat whole'],
    ['milk 2%', '2 milk'],
    ['', ''],
    ['  ,;  ', ''],
  ])('%p -> %p', (input, expected) => {
    expect(normalizeQuery(input)).toBe(expected);
  });

  it('gives the same key regardless of word order', () => {
    expect(normalizeQuery('cooked red beans')).toBe(
      normalizeQuery('red beans cooked'),
    );
  });

  it('gives the same key for different spellings of the same query', () => {
    expect(normalizeQuery('Avocado, Raw ')).toBe(normalizeQuery('avocado raw'));
  });
});
