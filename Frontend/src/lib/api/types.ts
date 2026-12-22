export type Translations = Record<string, string>;

export interface ZodiacSign {
  _id: string;
  code: string;
  order: number;
  name: string;
  westernName?: string;
  element: 'fire' | 'earth' | 'air' | 'water';
  lordCode: string;
  translations: Translations;
}
