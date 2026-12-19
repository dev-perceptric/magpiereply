import { ref } from 'vue';

const FOLDED_KEY = 'magpie-nav-folded';
const COLLAPSED_KEY = 'magpie-nav-collapsed';

const readFolded = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(FOLDED_KEY));
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
};

// Which sidebar groups are folded, and whether the whole sidebar is a narrow rail. Both survive a reload.
export const useNavCollapse = () => {
  const folded = ref(readFolded());
  const isCollapsed = ref(localStorage.getItem(COLLAPSED_KEY) === 'true');

  const isFolded = groupKey => folded.value.includes(groupKey);

  const toggle = groupKey => {
    folded.value = isFolded(groupKey)
      ? folded.value.filter(key => key !== groupKey)
      : [...folded.value, groupKey];
    localStorage.setItem(FOLDED_KEY, JSON.stringify(folded.value));
  };

  const toggleSidebar = () => {
    isCollapsed.value = !isCollapsed.value;
    localStorage.setItem(COLLAPSED_KEY, String(isCollapsed.value));
  };

  return { isFolded, toggle, isCollapsed, toggleSidebar };
};
