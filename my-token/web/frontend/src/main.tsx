import React from 'react';
import { createRoot } from 'react-dom/client';
import { GuildRegistry } from './GuildRegistry';
import './styles.css';
import '../connect-account.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode><GuildRegistry /></React.StrictMode>
);
