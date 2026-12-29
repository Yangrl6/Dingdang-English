import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  registerSW({
    immediate: true,
    onOfflineReady() {
      console.log('叮当英语已缓存完毕，支持离线背诵。');
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
