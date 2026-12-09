// src/main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import { GameStateProvider } from './context/GameState';
import App from './App';
import './index.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element not found');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      <GameStateProvider>
        <App />
      </GameStateProvider>
    </MotionConfig>
  </React.StrictMode>
);
