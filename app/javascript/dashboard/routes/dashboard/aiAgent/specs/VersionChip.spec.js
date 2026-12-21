import { mount, RouterLinkStub } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import VersionChip from '../components/VersionChip.vue';

withFullI18n();

const mountChip = (unpublishedCount, hasPublished = true) =>
  mount(VersionChip, {
    props: { unpublishedCount, hasPublished },
    global: { stubs: { RouterLink: RouterLinkStub } },
  });

describe('VersionChip', () => {
  it('says Live with a teal dot when nothing is waiting', () => {
    const wrapper = mountChip(0);
    expect(wrapper.text()).toBe('Live');
    expect(wrapper.find('.bg-n-teal-9').exists()).toBe(true);
    expect(wrapper.find('.i-lucide-git-branch').exists()).toBe(true);
  });

  it('says Not published yet with a neutral dot before the first publish', () => {
    const wrapper = mountChip(0, false);
    expect(wrapper.text()).toBe('Not published yet');
    expect(wrapper.find('.bg-n-slate-9').exists()).toBe(true);
    expect(wrapper.find('.bg-n-teal-9').exists()).toBe(false);
    expect(wrapper.find('.i-lucide-git-branch').exists()).toBe(true);
  });

  it('still shows the draft count before the first publish', () => {
    expect(mountChip(2, false).text()).toBe('Draft · 2 changes');
  });

  it('counts the changes with a blue dot', () => {
    const wrapper = mountChip(2);
    expect(wrapper.text()).toBe('Draft · 2 changes');
    expect(wrapper.find('.bg-n-amber-9').exists()).toBe(true);
  });

  it('uses the singular for one change and links to versions', () => {
    const wrapper = mountChip(1);
    expect(wrapper.text()).toBe('Draft · 1 change');
    expect(wrapper.findComponent(RouterLinkStub).props('to')).toEqual({
      name: 'ai_agent_versions',
    });
  });
});
