import { normalizeQuery } from './normalize-query';

describe('normalizeQuery', () => {
  it.each([
    ['Avocado', 'avocado'],
    ['  avocado  ', 'avocado'],
    ['Avocado, raw', 'avocado raw'],
    ['egg   omelet', 'egg omelet'],
    ['Jalapeño', 'jalapeno'],
    ['bread (whole-wheat)', 'bread whole wheat'],
    ['milk 2%', 'milk 2'],
    ['', ''],
    ['  ,;  ', ''],
  ])('%p -> %p', (input, expected) => {
    expect(normalizeQuery(input)).toBe(expected);
  });

  it('gives the same key for different spellings of the same query', () => {
    expect(normalizeQuery('Avocado, Raw ')).toBe(normalizeQuery('avocado raw'));
  });
});
