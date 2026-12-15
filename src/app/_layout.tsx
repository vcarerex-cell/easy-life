import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { initializeDatabase } from '../database/db';

export default function RootLayout() {
  useEffect(() => {
    initializeDatabase()
      .then(() => console.log('EASY LIFE database connected!'))
      .catch((error) => console.error('Database error:', error));
  }, []);

  return (
    <>
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
      </Stack>
    </>
  );
}
