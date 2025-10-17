import React from 'react';
import { Stack } from 'expo-router';
import { AuthProvider } from '../contexts/AuthContext';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <Stack
            screenOptions={{
              headerShown: false,
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="login" />
            <Stack.Screen name="register" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="property/[id]"
              options={{
                headerShown: true,
                title: 'Detalle de Propiedad',
                headerBackTitle: 'Volver',
              }}
            />
            <Stack.Screen
              name="subscription/plans"
              options={{
                headerShown: true,
                title: 'Planes de Suscripción',
                headerBackTitle: 'Volver',
              }}
            />
            <Stack.Screen
              name="subscription/success"
              options={{
                headerShown: true,
                title: 'Suscripción Exitosa',
                headerBackTitle: 'Inicio',
              }}
            />
            <Stack.Screen
              name="my-properties"
              options={{
                headerShown: true,
                title: 'Mis Publicaciones',
                headerBackTitle: 'Volver',
              }}
            />
          </Stack>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
