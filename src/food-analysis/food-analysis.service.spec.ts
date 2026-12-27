import { FoodAnalysisService } from './food-analysis.service';
import { IdentifiedFood } from 'src/food-recognition/dto/food-identification.dto';

describe('FoodAnalysisService', () => {
  let service: FoodAnalysisService;
  let recognitionService: { identifyFoods: jest.Mock };
  let foodCatalogService: { resolve: jest.Mock };
  let calculationService: { calculateNutrition: jest.Mock };
  let foodsService: { remember: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();
    recognitionService = { identifyFoods: jest.fn() };
    foodCatalogService = { resolve: jest.fn() };
    calculationService = { calculateNutrition: jest.fn() };
    foodsService = { remember: jest.fn().mockResolvedValue(undefined) };

    service = new FoodAnalysisService(
      recognitionService as never,
      foodCatalogService as never,
      calculationService,
      foodsService as never,
    );
  });

  it('orquesta: identifica -> resuelve en el catálogo -> calcula', async () => {
    const identified: IdentifiedFood[] = [
      {
        name: 'Patata',
        usdaQuery: 'roasted potato',
        estimatedGrams: 150,
        confidence: 0.8,
      },
    ];

    recognitionService.identifyFoods.mockResolvedValue({ foods: identified });
    foodCatalogService.resolve.mockResolvedValue({
      fdcId: 1,
      name: 'potato roasted',
      calories: 149,
      protein: 2,
      carbohydrates: 30,
      fat: 1,
    });

    await service.analyzeFood('user-1', Buffer.from('img'));

    expect(recognitionService.identifyFoods).toHaveBeenCalled();
    expect(foodCatalogService.resolve).toHaveBeenCalledWith('roasted potato', {
      isBeverage: undefined,
    });
    // El nombre reconocido queda apuntado para añadirlo a mano después
    expect(foodsService.remember).toHaveBeenCalledWith([
      { name: 'Patata', usdaQuery: 'roasted potato', isBeverage: false },
    ]);
    expect(calculationService.calculateNutrition).toHaveBeenCalledWith({
      foods: [
        {
          name: 'Patata',
          estimatedGrams: 150,
          confidence: 0.8,
          nutrition: [
            {
              fdcId: 1,
              name: 'potato roasted',
              calories: 149,
              protein: 2,
              carbohydrates: 30,
              fat: 1,
            },
          ],
        },
      ],
    });
  });

  it('no consulta el catálogo si Gemini no identifica nada', async () => {
    recognitionService.identifyFoods.mockResolvedValue({ foods: [] });

    const result = await service.analyzeFood('user-1', Buffer.from('img'));

    expect(foodCatalogService.resolve).not.toHaveBeenCalled();
    expect(result.totals.calories).toBe(0);
  });

  it('pasa nutrition vacío si el catálogo no encuentra el alimento', async () => {
    recognitionService.identifyFoods.mockResolvedValue({
      foods: [
        { name: 'Cosa', usdaQuery: 'xyz', estimatedGrams: 50, confidence: 0.3 },
      ],
    });
    foodCatalogService.resolve.mockResolvedValue(null);

    await service.analyzeFood('user-1', Buffer.from('img'));

    expect(calculationService.calculateNutrition).toHaveBeenCalledWith({
      foods: [
        { name: 'Cosa', estimatedGrams: 50, confidence: 0.3, nutrition: [] },
      ],
    });
  });
});
