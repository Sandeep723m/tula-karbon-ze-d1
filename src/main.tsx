import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './workspace.css';
import './dashboard-glass.css';
import { ProductMotionProvider } from './components/workspace/ProductMotion';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ProductMotionProvider><App /></ProductMotionProvider>
  </StrictMode>,
);
