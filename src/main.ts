import { createApp } from 'vue';
import { router } from './router';
import './colors.css';
import './style.css';
import App from './app.vue';
import Modal from './components/modal.vue';
import { i18n, loadLocaleMessages } from './i18n';

// Import and register the custom hex-view element
import '@tomsoftware/hex-view-control';

await loadLocaleMessages();

const app = createApp(App);

app.component('Modal', Modal);
app.use(i18n);
app.use(router);
app.mount('#app');
