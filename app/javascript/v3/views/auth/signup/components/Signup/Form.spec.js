import { flushPromises, shallowMount } from '@vue/test-utils';
import SignupForm from './Form.vue';
import FormInput from '../../../../../components/Form/Input.vue';
import { register } from '../../../../../api/auth';

vi.mock('../../../../../api/auth', () => ({ register: vi.fn() }));
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: key => key }) }));
vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('vuex', () => ({
  useStore: () => ({ getters: { 'globalConfig/get': {} } }),
}));

describe('sign-up form', () => {
  it('lets someone sign up with a Gmail address', async () => {
    window.chatwootConfig = {};
    register.mockResolvedValue({});
    const wrapper = shallowMount(SignupForm, {
      global: { mocks: { $t: key => key } },
    });
    const [email, password] = wrapper.findAllComponents(FormInput);
    await email.vm.$emit('update:modelValue', 'jane@gmail.com');
    await password.vm.$emit('update:modelValue', 'Passw0rd!');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(register).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'jane@gmail.com' })
    );
  });
});
