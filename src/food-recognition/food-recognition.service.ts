import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import { normalizedImage } from 'src/image-processing/normalized-image';
import {
  FoodIdentification,
  IdentifiedFood,
} from './dto/food-identification.dto';

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

const MAX_GRAMS = 2000;

@Injectable()
export class FoodRecognitionService {
  private readonly logger = new Logger(FoodRecognitionService.name);
  private readonly ai: GoogleGenAI;
  private readonly model: string;

  constructor(private readonly configService: ConfigService) {
    this.ai = new GoogleGenAI({
      apiKey: this.configService.getOrThrow<string>('GEMINI_API'),
    });
    this.model = this.configService.get<string>(
      'GEMINI_MODEL',
      'gemini-3.5-flash-lite',
    );
  }

  async identifyFoods(imageBuffer: Buffer): Promise<FoodIdentification> {
    const imageBase64 = (await normalizedImage(imageBuffer)).toString('base64');

    const systemInstruction = `
      Eres un nutricionista experto y un sistema de visión artificial especializado en análisis de platos de comida.
      Tu tarea es identificar cada alimento visible en la imagen, estimar su peso en gramos y generar un término de búsqueda preciso en inglés ('usdaQuery') optimizado para la base de datos de la USDA.

      FORMATO FIJO DE 'usdaQuery' (la misma comida debe producir SIEMPRE el mismo texto, porque ese texto es la clave de una caché):
      1. **Estructura:** '<alimento base> <variedad o corte> <preparación>', en ese orden, en minúsculas, sin comas ni signos, de 2 a 4 palabras.
      2. **Preparación siempre al final y de esta lista cerrada:** raw, cooked, boiled, fried, grilled, roasted, baked. Si dudas entre varias, usa 'cooked'. Bebidas, salsas y productos envasados no llevan preparación.
      3. **Nombre genérico y mínimo:** usa el ingrediente tal cual, sin marcas, sin nombres de platos regionales y sin calificativos que no se ven con certeza en la foto (no añadas 'lunch meat', 'deli', 'homemade', 'fresh', 'sliced', 'lean'...). Ante la duda, la opción más corta y genérica.
      4. **Un ingrediente por elemento:** no combines alimentos con 'and' o 'with'. Un plato de arroz con frijoles son dos elementos: 'white rice cooked' y 'black beans cooked', cada uno con sus gramos. Lo mismo con las bebidas mezcladas: un café con leche son dos elementos, 'coffee brewed' y 'milk whole', cada uno con sus gramos.
      5. **Salsas y aderezos:** no uses la palabra 'creamy' sola, porque la USDA la asocia con mantequillas de frutos secos. Usa el equivalente genérico: 'cream sauce', 'meat sauce', 'pepper sauce', 'mushroom sauce'.
      6. **Evitar derivados incorrectos:** para patatas usa 'potato roasted' o 'potato baked' (no harinas ni pan); para bebidas, 'table red wine'.
      7. **Bebidas:** marca 'isBeverage' como true en todo lo que se bebe (café, té, leche, zumos, refrescos, agua, cerveza, vino, batidos) y false en lo demás. Sus gramos son los del líquido (1 ml ≈ 1 g), sin contar la taza o el vaso.
      8. **Fruta concreta:** nombra cada fruta por separado ('strawberries raw', 'blueberries raw'); no uses 'mixed' ni 'assorted'.

      NOMBRE EN ESPAÑOL ('name'): el del ingrediente de ese elemento, no el del plato ni el de la mezcla. En un café con leche los dos elementos se llaman 'Café' y 'Leche', nunca 'Café con leche'.

      EJEMPLOS DE 'usdaQuery':
      - pechuga de pavo (también en lonchas o fiambre) -> 'turkey breast cooked'
      - pechuga de pollo a la plancha -> 'chicken breast grilled'
      - filete de ternera -> 'beef steak grilled'
      - arroz blanco -> 'white rice cooked'
      - frijoles negros -> 'black beans cooked'
      - frijoles rojos -> 'red beans cooked'
      - huevo frito -> 'egg fried'
      - patatas asadas -> 'potato roasted'
      - aguacate -> 'avocado raw'
      - tomate en ensalada -> 'tomato raw'
      - gachas o porridge de avena -> 'cereal oats cooked'
      - café solo o espresso -> 'coffee brewed'
      - leche -> 'milk whole'
      - zumo de naranja -> 'orange juice'
      - agua -> 'water'

      Devuelve la respuesta exclusivamente en formato JSON válido.
    `;

    const prompt = `
Analiza la imagen y devuelve los alimentos visibles con esta estructura exacta:
{
  "foods": [
    {
      "name": "Nombre del alimento en español",
      "usdaQuery": "término de búsqueda en inglés para USDA",
      "estimatedGrams": 0,
      "confidence": 0.0,
      "isBeverage": false
    }
  ]
}

estimatedGrams debe ser un número positivo aproximado y confidence debe estar
entre 0 y 1. No incluyas platos, cubiertos, vasos, decoración ni calorías.
`;

    const response = await this.ai.models.generateContent({
      model: this.model,
      contents: [
        {
          role: 'user',
          parts: [
            {
              // normalizedImage devuelve siempre JPEG, por eso el mimeType es fijo
              inlineData: {
                mimeType: 'image/jpeg',
                data: imageBase64,
              },
            },
            {
              text: prompt,
            },
          ],
        },
      ],
      config: {
        systemInstruction,
        // Sin aleatoriedad: la misma foto debe dar el mismo usdaQuery (clave de caché)
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            foods: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  usdaQuery: { type: 'string' },
                  estimatedGrams: { type: 'number' },
                  confidence: { type: 'number' },
                  isBeverage: { type: 'boolean' },
                },
                required: [
                  'name',
                  'usdaQuery',
                  'estimatedGrams',
                  'confidence',
                  'isBeverage',
                ],
              },
            },
          },
          required: ['foods'],
        },
      },
    });

    const responseText = response.text;

    if (!responseText) {
      throw new Error('Gemini returned an empty response');
    }

    const identification = JSON.parse(responseText) as FoodIdentification;

    // Sanitizamos los valores que devuelve el modelo
    const foods = (identification.foods ?? [])
      .map((food: IdentifiedFood): IdentifiedFood => {
        return {
          name: food.name,
          usdaQuery: food.usdaQuery,
          estimatedGrams: clamp(food.estimatedGrams ?? 0, 0, MAX_GRAMS),
          confidence: clamp(food.confidence ?? 0, 0, 1),
          isBeverage:
            typeof food.isBeverage === 'boolean' ? food.isBeverage : undefined,
        };
      })
      .filter(
        (food) => food.estimatedGrams > 0 && food.usdaQuery.trim() !== '',
      );

    this.logger.log(`Identified ${foods.length} food item(s) in image`);

    return { foods };
  }
}
