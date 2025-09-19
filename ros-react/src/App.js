// src/App.js

import React from 'react';
import './App.css';
import PGMViewer from './PGMViewer';
import InputForm from './InputForm';

function App() {
  return (
    <div className="App">
      <header className="App-header">
        <h1>ROS 맵 뷰어</h1>
      </header>
      <main>
        <PGMViewer />
        <InputForm />
      </main>
    </div>
  );
}

export default App;
