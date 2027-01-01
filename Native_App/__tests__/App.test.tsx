/**
 * @format
 */

import { Linking } from 'react-native';
import ReactTestRenderer, {
  act,
  type ReactTestRenderer as Renderer,
} from 'react-test-renderer';
import App from '../App';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const person = {
  _id: '1',
  displayName: 'Guru Mani',
  slug: 'mani',
  headline: 'Vedic',
  experienceYears: 12,
  languages: ['ta'],
  specializations: ['vedic'],
  rates: { chat: 3000, audio: 0, video: 0 },
  availability: { chat: true, audio: false, video: false },
  isOnline: false,
  featured: false,
  rating: 4.5,
  reviewCount: 2,
  consultationCount: 9,
};
const bot = {
  ...person,
  _id: '2',
  displayName: 'AstroBot',
  slug: 'astrobot',
  rates: { chat: 90, audio: 0, video: 0 },
  isAi: true,
  freeChat: true,
  isOnline: true,
};

let app: Renderer;
/** Every piece of text on screen. */
const texts = (node: any): string[] =>
  typeof node === 'string'
    ? [node]
    : [node].flat().flatMap(n => (n?.children ?? []).flatMap(texts));
const shown = () => texts(app.toJSON());
const press = (match: (p: Record<string, any>) => boolean) =>
  act(async () => {
    app.root
      .findAll(n => !!n.props.onPress && match(n.props))[0]
      .props.onPress();
  });
const openTab = () =>
  press(p => p.accessibilityRole === 'tab' && !p.accessibilityState.selected);

beforeEach(async () => {
  globalThis.fetch = jest.fn((url: string) => {
    const data = url.includes('/public/astrologers?')
      ? { items: [bot, person], total: 2, page: 1, limit: 24 }
      : url.includes('/public/astrologers/')
      ? { astrologer: bot, reviews: [] }
      : [];
    return Promise.resolve({
      json: () => Promise.resolve({ success: true, data }),
    });
  }) as unknown as typeof fetch;
  await act(async () => {
    app = ReactTestRenderer.create(<App />);
  });
});
afterEach(() => act(async () => app.unmount()));

test('starts with the rasi screen', () => {
  expect(shown()).toContain('Choose your moon sign');
});

test('cards name the button by online status and price AstroBot per 10 minutes', async () => {
  await openTab();
  expect(shown()).toContain('Book Consulting Now');
  expect(shown()).toContain('Book Consulting');
  expect(shown()).toContain('₹9');
  expect(shown()).toContain('₹30');
  expect(shown()).toContain('Free chat');
});

test('a card opens the profile, which continues on the website', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await openTab();
  await press(p => String(p.accessibilityLabel).startsWith('AstroBot'));
  expect(shown().join('')).toContain('our AI provider, Anthropic');
  await press(p => p.accessibilityRole === 'link');
  expect(open).toHaveBeenCalledWith(
    expect.stringMatching(/:3000\/astrologers\/astrobot$/),
  );
});
