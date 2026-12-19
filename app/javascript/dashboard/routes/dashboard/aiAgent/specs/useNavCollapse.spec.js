import { useNavCollapse } from '../composables/useNavCollapse';

describe('useNavCollapse', () => {
  beforeEach(() => localStorage.clear());

  it('folds and unfolds a group and remembers it', () => {
    const nav = useNavCollapse();
    expect(nav.isFolded('TRAIN')).toBe(false);
    nav.toggle('TRAIN');
    expect(nav.isFolded('TRAIN')).toBe(true);
    expect(localStorage.getItem('magpie-nav-folded')).toBe('["TRAIN"]');
    nav.toggle('TRAIN');
    expect(nav.isFolded('TRAIN')).toBe(false);
    expect(localStorage.getItem('magpie-nav-folded')).toBe('[]');
  });

  it('collapses the sidebar and remembers it', () => {
    const nav = useNavCollapse();
    expect(nav.isCollapsed.value).toBe(false);
    nav.toggleSidebar();
    expect(nav.isCollapsed.value).toBe(true);
    expect(localStorage.getItem('magpie-nav-collapsed')).toBe('true');
    expect(useNavCollapse().isCollapsed.value).toBe(true);
  });

  it('ignores a broken stored value', () => {
    localStorage.setItem('magpie-nav-folded', 'not json');
    expect(useNavCollapse().isFolded('TRAIN')).toBe(false);
  });
});
