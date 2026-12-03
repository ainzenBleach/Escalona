/**
 * Componente principal da aplicação
 */

import React from 'react';
import { i18n } from './i18n/pt-BR';

export default function App() {
  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', padding: '20px' }}>
      <h1>Escalona - 0.1.0</h1>
      <p>Planejamento de escalas semanais</p>
      <p>Status: Em desenvolvimento</p>
    </div>
  );
}