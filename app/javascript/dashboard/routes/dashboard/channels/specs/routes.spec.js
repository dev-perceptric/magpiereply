import { routes } from '../routes';

describe('channels routes', () => {
  // The menu hides an item whose route the person can't open.
  it('are for administrators only', () => {
    expect(routes.map(route => route.name)).toEqual([
      'channels_index',
      'channels_add',
    ]);
    routes.forEach(route =>
      expect(route.meta.permissions).toEqual(['administrator'])
    );
  });
});
