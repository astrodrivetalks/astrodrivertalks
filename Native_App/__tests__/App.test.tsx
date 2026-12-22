/**
 * @format
 */

import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

beforeEach(() => {
  globalThis.fetch = jest.fn(() =>
    Promise.resolve({
      json: () => Promise.resolve({ success: true, data: [] }),
    }),
  ) as unknown as typeof fetch;
});

test('renders correctly', async () => {
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<App />);
  });
});
