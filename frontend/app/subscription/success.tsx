import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { subscriptionsAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';

export default function SubscriptionSuccessScreen() {
  const router = useRouter();
  const { session_id } = useLocalSearchParams();
  const { refreshUser } = useAuth();
  const [isChecking, setIsChecking] = useState(true);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    if (session_id) {
      checkPaymentStatus();
    }
  }, [session_id]);

  const checkPaymentStatus = async () => {
    try {
      const status = await subscriptionsAPI.getCheckoutStatus(session_id as string);
      
      if (status.payment_status === 'paid') {
        setPaymentSuccess(true);
        await refreshUser();
      } else if (attempts < 5) {
        // Retry after 2 seconds
        setTimeout(() => {
          setAttempts(attempts + 1);
          checkPaymentStatus();
        }, 2000);
        return;
      }
    } catch (error) {
      console.error('Error checking payment:', error);
    } finally {
      setIsChecking(false);
    }
  };

  if (isChecking) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.checkingText}>Verificando tu pago...</Text>
        <Text style={styles.waitText}>Por favor espera un momento</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {paymentSuccess ? (
        <>
          <View style={styles.successIcon}>
            <Ionicons name="checkmark-circle" size={100} color="#4CAF50" />
          </View>
          <Text style={styles.title}>¡Suscripción Exitosa!</Text>
          <Text style={styles.message}>
            Tu pago ha sido procesado correctamente. Ya puedes publicar propiedades en la plataforma.
          </Text>
          <TouchableOpacity
            style={styles.button}
            onPress={() => router.replace('/(tabs)/publish')}
          >
            <Text style={styles.buttonText}>Publicar Propiedad</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.button, styles.secondaryButton]}
            onPress={() => router.replace('/(tabs)')}
          >
            <Text style={[styles.buttonText, styles.secondaryButtonText]}>Ir al Inicio</Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <View style={styles.warningIcon}>
            <Ionicons name="time-outline" size={100} color="#FF9800" />
          </View>
          <Text style={styles.title}>Pago en Proceso</Text>
          <Text style={styles.message}>
            Tu pago está siendo procesado. Esto puede tomar algunos minutos. Te notificaremos cuando esté listo.
          </Text>
          <TouchableOpacity style={styles.button} onPress={() => router.replace('/(tabs)')}>
            <Text style={styles.buttonText}>Volver al Inicio</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#fff',
  },
  successIcon: {
    marginBottom: 24,
  },
  warningIcon: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
    textAlign: 'center',
  },
  message: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  checkingText: {
    fontSize: 18,
    color: '#333',
    marginTop: 16,
  },
  waitText: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
  },
  button: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    padding: 16,
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  secondaryButtonText: {
    color: '#007AFF',
  },
});
