import { computed, ref, watch } from 'vue';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { useMapGetter } from 'dashboard/composables/store';
import { ID_LISTS, nameOf } from '../helpers/changeText';

const namesById = (items, name = nameOf) =>
  Object.fromEntries(items.map(item => [item.id, name(item)]));

// The names of everything a set of AI drafts points to, such as the policies one
// links to, by list and then id. A list is missing until it loads.
export const useItemNames = changes => {
  const inboxes = useMapGetter('inboxes/getInboxes');
  const loaded = ref({});

  const versions = computed(() =>
    changes().flatMap(change =>
      [change.before, change.value]
        .filter(Boolean)
        .map(item => ({ section: change.section, item }))
    )
  );
  const listsNeeded = computed(() =>
    Object.keys(ID_LISTS)
      .filter(field =>
        versions.value.some(
          ({ item }) => Array.isArray(item[field]) && item[field].length
        )
      )
      .map(field => ID_LISTS[field])
      .filter(list => list !== 'inboxes')
  );

  const load = async list => {
    try {
      const { data } = await aiAgentAPI.trainSection(list);
      const names = namesById(data.draft.value.items);
      loaded.value = { ...loaded.value, [list]: names };
    } catch {
      // The review still works without the names: it says how many are picked.
    }
  };
  watch(
    listsNeeded,
    lists => lists.filter(list => !loaded.value[list]).forEach(load),
    { immediate: true }
  );

  // Drafts can point to something they add or remove themselves, so their own
  // names count too.
  return computed(() => ({
    ...Object.fromEntries(
      Object.entries(loaded.value).map(([list, names]) => [
        list,
        {
          ...namesById(
            versions.value
              .filter(({ section }) => section === list)
              .map(({ item }) => item)
          ),
          ...names,
        },
      ])
    ),
    inboxes: namesById(inboxes.value ?? [], inbox => inbox.name),
  }));
};
