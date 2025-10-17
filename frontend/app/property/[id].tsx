import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Image,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Linking,
  Alert,
  Dimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { propertiesAPI, Property } from '../../services/api';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

export default function PropertyDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [property, setProperty] = useState<Property | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  useEffect(() => {
    loadProperty();
  }, [id]);

  const loadProperty = async () => {
    try {
      const data = await propertiesAPI.getById(id as string);
      setProperty(data);
    } catch (error) {
      Alert.alert('Error', 'No se pudo cargar la propiedad');
      router.back();
    } finally {
      setIsLoading(false);
    }
  };

  const handleContact = (type: 'email' | 'phone' | 'whatsapp') => {
    if (!property) return;

    switch (type) {
      case 'email':
        if (property.contacto_email) {
          Linking.openURL(`mailto:${property.contacto_email}`);
        }
        break;
      case 'phone':
        if (property.contacto_telefono) {
          Linking.openURL(`tel:${property.contacto_telefono}`);
        }
        break;
      case 'whatsapp':
        if (property.contacto_whatsapp) {
          Linking.openURL(`https://wa.me/${property.contacto_whatsapp}`);
        }
        break;
    }
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!property) {
    return null;
  }

  return (
    <ScrollView style={styles.container}>
      {/* Image Gallery */}
      <View style={styles.imageContainer}>
        {property.imagenes_base64 && property.imagenes_base64.length > 0 ? (
          <>
            <Image
              source={{
                uri: `data:image/jpeg;base64,${property.imagenes_base64[currentImageIndex]}`,
              }}
              style={styles.mainImage}
            />
            {property.imagenes_base64.length > 1 && (
              <View style={styles.imageIndicators}>
                {property.imagenes_base64.map((_, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.indicator,
                      currentImageIndex === index && styles.indicatorActive,
                    ]}
                    onPress={() => setCurrentImageIndex(index)}
                  />
                ))}
              </View>
            )}
          </>
        ) : (
          <View style={[styles.mainImage, styles.noImage]}>
            <Ionicons name="home-outline" size={64} color="#ccc" />
          </View>
        )}
        {property.destacado && (
          <View style={styles.featuredBadge}>
            <Ionicons name="star" size={20} color="#FFD700" />
            <Text style={styles.featuredText}>Destacado</Text>
          </View>
        )}
      </View>

      {/* Property Info */}
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>{property.titulo}</Text>
          <View
            style={[
              styles.typeBadge,
              property.tipo === 'renta' ? styles.typeBadgeRenta : styles.typeBadgeVenta,
            ]}
          >
            <Text style={styles.typeBadgeText}>{property.tipo.toUpperCase()}</Text>
          </View>
        </View>

        <Text style={styles.price}>${property.precio.toLocaleString('es-MX')} MXN</Text>

        <View style={styles.infoRow}>
          <Ionicons name="location" size={18} color="#007AFF" />
          <Text style={styles.location}>{property.direccion}</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="home" size={18} color="#007AFF" />
          <Text style={styles.typeText}>{property.tipo_inmueble}</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="eye" size={18} color="#007AFF" />
          <Text style={styles.visitsText}>{property.visitas} visitas</Text>
        </View>

        <View style={styles.divider} />

        <Text style={styles.sectionTitle}>Descripción</Text>
        <Text style={styles.description}>{property.descripcion}</Text>

        <View style={styles.divider} />

        <Text style={styles.sectionTitle}>Contacto</Text>
        <View style={styles.contactButtons}>
          {property.contacto_whatsapp && (
            <TouchableOpacity
              style={[styles.contactButton, styles.whatsappButton]}
              onPress={() => handleContact('whatsapp')}
            >
              <Ionicons name="logo-whatsapp" size={24} color="#fff" />
              <Text style={styles.contactButtonText}>WhatsApp</Text>
            </TouchableOpacity>
          )}
          {property.contacto_telefono && (
            <TouchableOpacity
              style={[styles.contactButton, styles.phoneButton]}
              onPress={() => handleContact('phone')}
            >
              <Ionicons name="call" size={24} color="#fff" />
              <Text style={styles.contactButtonText}>Llamar</Text>
            </TouchableOpacity>
          )}
          {property.contacto_email && (
            <TouchableOpacity
              style={[styles.contactButton, styles.emailButton]}
              onPress={() => handleContact('email')}
            >
              <Ionicons name="mail" size={24} color="#fff" />
              <Text style={styles.contactButtonText}>Email</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageContainer: {
    position: 'relative',
  },
  mainImage: {
    width: width,
    height: 300,
    backgroundColor: '#f0f0f0',
  },
  noImage: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageIndicators: {
    position: 'absolute',
    bottom: 16,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    marginHorizontal: 4,
  },
  indicatorActive: {
    backgroundColor: '#fff',
  },
  featuredBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  featuredText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  content: {
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  title: {
    flex: 1,
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginRight: 12,
  },
  typeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  typeBadgeRenta: {
    backgroundColor: '#4CAF50',
  },
  typeBadgeVenta: {
    backgroundColor: '#FF9800',
  },
  typeBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  price: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#007AFF',
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  location: {
    fontSize: 16,
    color: '#666',
    marginLeft: 8,
    flex: 1,
  },
  typeText: {
    fontSize: 16,
    color: '#666',
    marginLeft: 8,
    textTransform: 'capitalize',
  },
  visitsText: {
    fontSize: 14,
    color: '#999',
    marginLeft: 8,
  },
  divider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginVertical: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  description: {
    fontSize: 16,
    color: '#666',
    lineHeight: 24,
  },
  contactButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
  },
  contactButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginRight: 8,
    marginBottom: 8,
  },
  whatsappButton: {
    backgroundColor: '#25D366',
  },
  phoneButton: {
    backgroundColor: '#007AFF',
  },
  emailButton: {
    backgroundColor: '#FF9800',
  },
  contactButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});
