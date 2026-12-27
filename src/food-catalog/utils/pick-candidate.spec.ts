import type { FoodCandidate } from 'src/nutrition/dto/nutrition-values.dto';
import { matchCoverage, pickBestCandidate } from './pick-candidate';

const candidate = (
  fdcId: number,
  category: string,
  calories: number | null,
  name: string,
): FoodCandidate => ({
  fdcId,
  name,
  category,
  calories,
  protein: null,
  carbohydrates: null,
  fat: null,
});

// Resultados reales de la USDA (Foundation + SR Legacy), en su orden
const coffeeWithMilk = [
  candidate(
    169637,
    'Sweets',
    549,
    'Candies, milk chocolate coated coffee beans',
  ),
  candidate(
    171880,
    'Beverages',
    71,
    'Beverages, coffee, ready to drink, milk based, sweetened',
  ),
  candidate(
    174119,
    'Beverages',
    60,
    'Beverages, coffee, ready to drink, iced, mocha, milk based',
  ),
];

const milkWhole = [
  candidate(
    170845,
    'Dairy and Egg Products',
    299,
    'Cheese, mozzarella, whole milk',
  ),
  candidate(
    170851,
    'Dairy and Egg Products',
    150,
    'Cheese, ricotta, whole milk',
  ),
  candidate(
    172225,
    'Dairy and Egg Products',
    62,
    'Milk, buttermilk, fluid, whole',
  ),
  candidate(171284, 'Dairy and Egg Products', 61, 'Yogurt, plain, whole milk'),
];

const orangeJuice = [
  candidate(171354, 'Baby Foods', 45, 'Babyfood, juice, orange'),
  candidate(171355, 'Baby Foods', 43, 'Babyfood, juice, orange and apple'),
  candidate(169044, 'Beverages', 54, 'Beverages, Orange juice drink'),
];

const hotChocolate = [
  candidate(
    171887,
    'Beverages',
    400,
    'Cocoa mix, NESTLE, Rich Chocolate Hot Cocoa Mix',
  ),
  candidate(
    171277,
    'Dairy and Egg Products',
    77,
    'Milk, chocolate beverage, hot cocoa, homemade',
  ),
];

const water = [
  candidate(
    169301,
    'Vegetables and Vegetable Products',
    19,
    'Water convolvulus,raw',
  ),
  candidate(171856, 'Baked Products', 384, 'Crackers, water biscuits'),
  candidate(174158, 'Beverages', 0, 'Water, bottled, generic'),
];

const berries = [
  candidate(174113, 'Beverages', 0, 'Beverages, POWERADE, Zero, Mixed Berry'),
  candidate(
    170999,
    'Baby Foods',
    92,
    'Babyfood, banana with mixed berries, strained',
  ),
  candidate(9050, 'Fruits and Fruit Juices', 57, 'Blueberries, raw'),
];

const oliveOil = [
  candidate(748608, 'Fats and Oils', null, 'Oil, olive, extra virgin'),
  candidate(171413, 'Fats and Oils', 884, 'Oil, olive, salad or cooking'),
];

const salmon = [
  candidate(173577, 'Fats and Oils', 902, 'Fish oil, salmon'),
  candidate(
    175167,
    'Finfish and Shellfish Products',
    179,
    'Fish, salmon, chinook, raw',
  ),
];

const brownRice = [
  candidate(
    174581,
    'Sausages and Luncheon Meats',
    407,
    'Pork sausage rice links, brown and serve, cooked',
  ),
  candidate(
    169704,
    'Cereal Grains and Pasta',
    123,
    'Rice, brown, long-grain, cooked',
  ),
];

const roastedPotato = [
  candidate(168446, 'Vegetables and Vegetable Products', 357, 'Potato flour'),
  candidate(
    170436,
    'Vegetables and Vegetable Products',
    93,
    'Potatoes, baked, flesh and skin, without salt',
  ),
];

describe('pickBestCandidate', () => {
  it('devuelve null sin candidatos', () => {
    expect(pickBestCandidate('coffee', [])).toBeNull();
  });

  it.each([
    ['coffee with milk', coffeeWithMilk, 171880],
    ['milk whole', milkWhole, 172225],
    ['orange juice', orangeJuice, 169044],
    ['hot chocolate', hotChocolate, 171277],
    ['water', water, 174158],
  ])('bebida "%s": elige la bebida y no un derivado', (query, list, fdcId) => {
    expect(pickBestCandidate(query, list, { isBeverage: true })?.fdcId).toBe(
      fdcId,
    );
  });

  it('descarta el dulce de café aunque Gemini no marque la bebida', () => {
    expect(
      pickBestCandidate('coffee with milk', coffeeWithMilk)?.fdcId,
    ).not.toBe(169637);
  });

  it('un alimento sólido no se resuelve a una bebida ni a un potito', () => {
    expect(
      pickBestCandidate('blueberries raw', berries, { isBeverage: false })
        ?.fdcId,
    ).toBe(9050);
  });

  it.each([
    ['salmon grilled', salmon, 175167],
    ['brown rice cooked', brownRice, 169704],
    ['potato roasted', roastedPotato, 170436],
  ])(
    '"%s": evita aceites, embutidos y harinas del mismo nombre',
    (query, list, fdcId) => {
      expect(pickBestCandidate(query, list, { isBeverage: false })?.fdcId).toBe(
        fdcId,
      );
    },
  );

  it('prefiere el candidato que trae calorías', () => {
    expect(pickBestCandidate('olive oil', oliveOil)?.fdcId).toBe(171413);
  });

  it('a igualdad respeta el orden de la USDA', () => {
    const tied = [
      candidate(
        1,
        'Vegetables and Vegetable Products',
        18,
        'Tomatoes, red, raw',
      ),
      candidate(
        2,
        'Vegetables and Vegetable Products',
        16,
        'Tomatoes, orange, raw',
      ),
    ];
    expect(pickBestCandidate('tomato raw', tied)?.fdcId).toBe(1);
  });
});

describe('matchCoverage', () => {
  it.each([
    ['banana raw', 'Bananas, raw', 1],
    ['cereal oats cooked', 'Cereals, oats, regular and quick, cooked', 1],
    ['screwdriver cocktail', 'Beverages, Cranberry juice cocktail', 0.5],
    ['croquette fried', 'Tofu, fried', 0],
  ])('"%s" frente a "%s" = %d', (query, name, expected) => {
    expect(matchCoverage(query, name)).toBe(expected);
  });
});
