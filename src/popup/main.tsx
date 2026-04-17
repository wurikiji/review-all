import { mount } from 'svelte';
import '../styles.css';
import PopupPage from '../routes/popup/+page.svelte';

mount(PopupPage, {
  target: document.getElementById('root')!,
});
