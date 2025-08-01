import React from 'react';
import { StatusBar } from 'expo-status-bar';
import ChartScreen from './src/components/ChartScreen'; // Import the component

export default function App() {
  return (
    <>
      <ChartScreen />
      <StatusBar style="auto" />
    </>
  );
}