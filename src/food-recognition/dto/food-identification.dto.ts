export interface IdentifiedFood {
  /** Nombre del alimento en español */
  name: string;
  /** Término de búsqueda en inglés optimizado para la USDA */
  usdaQuery: string;
  /** Gramos estimados por Gemini */
  estimatedGrams: number;
  /** Confianza de la estimación (0-1) */
  confidence: number;
  /** Es una bebida: ayuda a elegir el alimento correcto en la USDA */
  isBeverage?: boolean;
}

export interface FoodIdentification {
  foods: IdentifiedFood[];
}

/** Alimento escrito a mano, traducido a un término de búsqueda de la USDA */
export interface FoodDescription {
  usdaQuery: string;
  isBeverage: boolean;
}
