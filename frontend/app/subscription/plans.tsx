import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { plansAPI, subscriptionsAPI, Plan } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';

export default function PlansScreen() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);

  useEffect(() => {
    loadPlans();
  }, []);

  const loadPlans = async () => {
    try {
      const data = await plansAPI.getAll();
      setPlans(data);
    } catch (error) {
      Alert.alert('Error', 'No se pudieron cargar los planes');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubscribe = async (planId: string) => {
    if (selectedPlan) return;

    setSelectedPlan(planId);
    try {
      // Get origin URL (for web, use window.location.origin)
      const originUrl = typeof window !== 'undefined' ? window.location.origin : 'https://app.emergent.sh';
      
      const checkoutData = await subscriptionsAPI.createCheckout(planId, originUrl);
      
      // Open Stripe checkout in browser
      const supported = await Linking.canOpenURL(checkoutData.url);
      if (supported) {
        await Linking.openURL(checkoutData.url);
      } else {
        Alert.alert('Error', 'No se pudo abrir el enlace de pago');
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'No se pudo iniciar el proceso de pago');
    } finally {
      setSelectedPlan(null);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Planes de Suscripción</Text>
        <Text style={styles.subtitle}>
          Elige el plan que mejor se adapte a tus necesidades para publicar propiedades
        </Text>
      </View>

      {user?.tiene_suscripcion_activa && (
        <View style={styles.activeSubscriptionBanner}>
          <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
          <Text style={styles.activeSubscriptionText}>Ya tienes una suscripción activa</Text>
        </View>
      )}

      {plans.map((plan) => (
        <View key={plan._id} style={styles.planCard}>
          <View style={styles.planHeader}>
            <Text style={styles.planName}>{plan.nombre}</Text>
            {plan.duracion_dias === 365 && (
              <View style={styles.saveBadge}>
                <Text style={styles.saveText}>AHORRA</Text>
              </View>
            )}
          </View>

          <Text style={styles.planDescription}>{plan.descripcion}</Text>

          <View style={styles.priceContainer}>
            <Text style={styles.price}>${plan.precio.toLocaleString('es-MX')}</Text>
            <Text style={styles.priceUnit}>MXN</Text>
          </View>

          <View style={styles.featuresContainer}>
            <View style={styles.feature}>
              <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
              <Text style={styles.featureText}>Publicaciones ilimitadas</Text>
            </View>
            <View style={styles.feature}>
              <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
              <Text style={styles.featureText}>Soporte prioritario</Text>
            </View>
            <View style={styles.feature}>
              <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
              <Text style={styles.featureText}>
                Acceso por {plan.duracion_dias === 365 ? '1 año' : '30 días'}
              </Text>
            </View>
            <View style={styles.feature}>
              <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
              <Text style={styles.featureText}>Gestión completa de propiedades</Text>
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.subscribeButton,
              selectedPlan === plan._id && styles.subscribeButtonLoading,
              user?.tiene_suscripcion_activa && styles.subscribeButtonDisabled,
            ]}
            onPress={() => handleSubscribe(plan._id)}
            disabled={selectedPlan !== null || user?.tiene_suscripcion_activa}
          >
            {selectedPlan === plan._id ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.subscribeButtonText}>
                {user?.tiene_suscripcion_activa ? 'Ya estás suscrito' : 'Suscribirme'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      ))}

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Los pagos son procesados de forma segura a través de Stripe
        </Text>
        <Text style={styles.footerText}>Puedes cancelar tu suscripción en cualquier momento</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    padding: 24,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    lineHeight: 22,
  },
  activeSubscriptionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    padding: 16,
    margin: 16,
    borderRadius: 12,
  },
  activeSubscriptionText: {
    marginLeft: 12,
    fontSize: 16,
    color: '#2E7D32',
    fontWeight: '600',
  },
  planCard: {
    backgroundColor: '#fff',
    margin: 16,
    marginTop: 8,
    borderRadius: 16,
    padding: 24,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  planName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  saveBadge: {
    backgroundColor: '#FF9800',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  saveText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  planDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 24,
  },
  price: {
    fontSize: 40,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  priceUnit: {
    fontSize: 18,
    color: '#666',
    marginLeft: 8,
  },
  featuresContainer: {
    marginBottom: 24,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  featureText: {
    fontSize: 16,
    color: '#333',
    marginLeft: 12,
  },
  subscribeButton: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  subscribeButtonLoading: {
    opacity: 0.7,
  },
  subscribeButtonDisabled: {
    backgroundColor: '#ccc',
  },
  subscribeButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  footer: {
    padding: 24,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    marginBottom: 4,
  },
});
