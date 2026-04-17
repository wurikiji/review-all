import { mount } from 'svelte';
import '../styles.css';
import ReviewPage from '../routes/review/+page.svelte';

mount(ReviewPage, {
  target: document.getElementById('root')!,
});
