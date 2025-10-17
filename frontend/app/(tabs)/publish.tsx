import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { propertiesAPI } from '../../services/api';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';

export default function PublishScreen() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  const [titulo, setTitulo] = useState('');
  const [tipo, setTipo] = useState<'renta' | 'venta'>('renta');
  const [tipoInmueble, setTipoInmueble] = useState('casa');
  const [precio, setPrecio] = useState('');
  const [direccion, setDireccion] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [imagenes, setImagenes] = useState<string[]>([]);
  const [contactoEmail, setContactoEmail] = useState('');
  const [contactoTelefono, setContactoTelefono] = useState('');
  const [contactoWhatsapp, setContactoWhatsapp] = useState('');

  const pickImage = async () => {
    if (imagenes.length >= 5) {
      Alert.alert('Límite alcanzado', 'Puedes subir máximo 5 imágenes');
      return;
    }

    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert('Permiso denegado', 'Necesitas dar permisos para acceder a las fotos');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setImagenes([...imagenes, result.assets[0].base64]);
    }
  };

  const removeImage = (index: number) => {
    setImagenes(imagenes.filter((_, i) => i !== index));
  };

  const handlePublish = async () => {
    if (!user?.tiene_suscripcion_activa) {
      Alert.alert(
        'Suscripción requerida',
        'Necesitas una suscripción activa para publicar propiedades',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Ver Planes', onPress: () => router.push('/subscription/plans') },
        ]
      );
      return;
    }

    if (!titulo || !precio || !direccion || !descripcion) {
      Alert.alert('Error', 'Por favor completa todos los campos obligatorios');
      return;
    }

    if (imagenes.length === 0) {
      Alert.alert('Error', 'Debes subir al menos una imagen');
      return;
    }

    setIsLoading(true);
    try {
      await propertiesAPI.create({
        titulo,
        tipo,
        tipo_inmueble: tipoInmueble,
        precio: parseFloat(precio),
        direccion,
        descripcion,
        imagenes_base64: imagenes,
        contacto_email: contactoEmail || undefined,
        contacto_telefono: contactoTelefono || undefined,
        contacto_whatsapp: contactoWhatsapp || undefined,
      });

      Alert.alert('¡Éxito!', 'Tu propiedad ha sido publicada correctamente', [
        { text: 'Ver mis propiedades', onPress: () => router.push('/my-properties') },
        { text: 'OK', onPress: () => resetForm() },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'No se pudo publicar la propiedad');
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setTitulo('');
    setPrecio('');
    setDireccion('');
    setDescripcion('');
    setImagenes([]);
    setContactoEmail('');
    setContactoTelefono('');
    setContactoWhatsapp('');
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {!user?.tiene_suscripcion_activa && (
          <TouchableOpacity
            style={styles.subscriptionAlert}
            onPress={() => router.push('/subscription/plans')}
          >
            <Ionicons name="warning" size={24} color="#FF9800" />
            <Text style={styles.subscriptionAlertText}>
              Necesitas una suscripción activa para publicar. Toca aquí para ver planes.
            </Text>
          </TouchableOpacity>
        )}

        <Text style={styles.label}>Título *</Text>
        <TextInput
          style={styles.input}
          placeholder="Ej: Casa en renta en zona céntrica"
          value={titulo}
          onChangeText={setTitulo}
        />

        <Text style={styles.label}>Tipo de operación *</Text>
        <View style={styles.row}>
          <TouchableOpacity
            style={[styles.typeButton, tipo === 'renta' && styles.typeButtonActive]}
            onPress={() => setTipo('renta')}
          >
            <Text style={[styles.typeText, tipo === 'renta' && styles.typeTextActive]}>Renta</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.typeButton, tipo === 'venta' && styles.typeButtonActive]}
            onPress={() => setTipo('venta')}
          >
            <Text style={[styles.typeText, tipo === 'venta' && styles.typeTextActive]}>Venta</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Tipo de inmueble *</Text>
        <View style={styles.row}>
          {['casa', 'departamento', 'negocio', 'terreno'].map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.smallButton, tipoInmueble === t && styles.smallButtonActive]}
              onPress={() => setTipoInmueble(t)}
            >
              <Text
                style={[styles.smallText, tipoInmueble === t && styles.smallTextActive]}
                numberOfLines={1}
              >
                {t}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Precio (MXN) *</Text>
        <TextInput
          style={styles.input}
          placeholder="Ej: 5000"
          value={precio}
          onChangeText={setPrecio}
          keyboardType="numeric"
        />

        <Text style={styles.label}>Dirección *</Text>
        <TextInput
          style={styles.input}
          placeholder="Calle, número, colonia, ciudad"
          value={direccion}
          onChangeText={setDireccion}
        />

        <Text style={styles.label}>Descripción *</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Describe tu propiedad..."
          value={descripcion}
          onChangeText={setDescripcion}
          multiline
          numberOfLines={4}
        />

        <Text style={styles.label}>Imágenes * (máximo 5)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imageScroll}>
          {imagenes.map((img, index) => (
            <View key={index} style={styles.imageContainer}>
              <Image source={{ uri: `data:image/jpeg;base64,${img}` }} style={styles.image} />
              <TouchableOpacity style={styles.removeButton} onPress={() => removeImage(index)}>
                <Ionicons name="close-circle" size={24} color="#FF3B30" />
              </TouchableOpacity>
            </View>
          ))}
          {imagenes.length < 5 && (
            <TouchableOpacity style={styles.addImageButton} onPress={pickImage}>
              <Ionicons name="add" size={32} color="#007AFF" />
              <Text style={styles.addImageText}>Agregar foto</Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        <Text style={styles.sectionTitle}>Información de contacto</Text>

        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          placeholder="correo@ejemplo.com"
          value={contactoEmail}
          onChangeText={setContactoEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Teléfono</Text>
        <TextInput
          style={styles.input}
          placeholder="5512345678"
          value={contactoTelefono}
          onChangeText={setContactoTelefono}
          keyboardType="phone-pad"
        />

        <Text style={styles.label}>WhatsApp</Text>
        <TextInput
          style={styles.input}
          placeholder="5512345678"
          value={contactoWhatsapp}
          onChangeText={setContactoWhatsapp}
          keyboardType="phone-pad"
        />

        <TouchableOpacity
          style={[styles.publishButton, isLoading && styles.publishButtonDisabled]}
          onPress={handlePublish}
          disabled={isLoading || !user?.tiene_suscripcion_activa}
        >
          {isLoading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.publishButtonText}>Publicar Propiedad</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContent: {
    padding: 16,
  },
  subscriptionAlert: {
    flexDirection: 'row',
    backgroundColor: '#FFF3E0',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
    alignItems: 'center',
  },
  subscriptionAlertText: {
    flex: 1,
    marginLeft: 12,
    color: '#E65100',
    fontSize: 14,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  typeButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginRight: 8,
    alignItems: 'center',
  },
  typeButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  typeText: {
    fontSize: 16,
    color: '#666',
  },
  typeTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  smallButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginRight: 8,
    marginBottom: 8,
  },
  smallButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  smallText: {
    fontSize: 14,
    color: '#666',
    textTransform: 'capitalize',
  },
  smallTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  imageScroll: {
    marginBottom: 16,
  },
  imageContainer: {
    marginRight: 8,
    position: 'relative',
  },
  image: {
    width: 120,
    height: 120,
    borderRadius: 8,
  },
  removeButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#fff',
    borderRadius: 12,
  },
  addImageButton: {
    width: 120,
    height: 120,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  addImageText: {
    color: '#007AFF',
    fontSize: 12,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 24,
    marginBottom: 8,
  },
  publishButton: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 32,
    marginBottom: 32,
  },
  publishButtonDisabled: {
    opacity: 0.6,
  },
  publishButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
