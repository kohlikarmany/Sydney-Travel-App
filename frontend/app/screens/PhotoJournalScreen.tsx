import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  RefreshControl,
  Dimensions,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme } from '../theme';

const { width } = Dimensions.get('window');
const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function PhotoJournalScreen() {
  const [photos, setPhotos] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null);

  useEffect(() => {
    requestPermissions();
    loadPhotos();
  }, []);

  const requestPermissions = async () => {
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
      
      if (status !== 'granted' || cameraStatus !== 'granted') {
        Alert.alert(
          'Permissions Required',
          'Camera and photo library access are needed to capture and save your travel memories.',
          [{ text: 'OK' }]
        );
      }
    }
  };

  const loadPhotos = async () => {
    try {
      // Load from local storage first (offline capability)
      const storedPhotos = await AsyncStorage.getItem('photos');
      if (storedPhotos) {
        setPhotos(JSON.parse(storedPhotos));
      }
      
      // Then try to sync with backend
      try {
        const response = await fetch(`${BACKEND_URL}/api/photos`);
        if (response.ok) {
          const serverPhotos = await response.json();
          setPhotos(serverPhotos);
          await AsyncStorage.setItem('photos', JSON.stringify(serverPhotos));
        }
      } catch (error) {
        console.log('Offline mode: Using locally stored photos');
      }
    } catch (error) {
      console.error('Error loading photos:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPhotos();
    setRefreshing(false);
  };

  const takePhoto = async () => {
    Alert.alert(
      'Add Photo',
      'Choose how to add a photo to your journal',
      [
        { text: 'Camera', onPress: () => capturePhoto('camera') },
        { text: 'Photo Library', onPress: () => capturePhoto('library') },
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  const capturePhoto = async (source) => {
    try {
      const options = {
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: true,
      };

      let result;
      if (source === 'camera') {
        result = await ImagePicker.launchCameraAsync(options);
      } else {
        result = await ImagePicker.launchImageLibraryAsync(options);
      }

      if (!result.cancelled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        await savePhoto(asset);
      }
    } catch (error) {
      console.error('Error capturing photo:', error);
      Alert.alert('Error', 'Failed to capture photo. Please try again.');
    }
  };

  const savePhoto = async (asset) => {
    try {
      const photoData = {
        base64_data: asset.base64,
        filename: `photo_${Date.now()}.jpg`,
        timestamp: new Date().toISOString(),
        notes: null,
      };

      // Save locally first (offline capability)
      const updatedPhotos = [photoData, ...photos];
      setPhotos(updatedPhotos);
      await AsyncStorage.setItem('photos', JSON.stringify(updatedPhotos));

      // Try to sync with backend
      try {
        const response = await fetch(`${BACKEND_URL}/api/photos`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(photoData),
        });
        
        if (!response.ok) {
          console.log('Photo saved locally, will sync later');
        }
      } catch (error) {
        console.log('Offline mode: Photo saved locally');
      }
    } catch (error) {
      console.error('Error saving photo:', error);
      Alert.alert('Error', 'Failed to save photo. Please try again.');
    }
  };

  const deletePhoto = async (photoId, index) => {
    Alert.alert(
      'Delete Photo',
      'Are you sure you want to delete this photo?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Remove from local array
              const updatedPhotos = photos.filter((_, i) => i !== index);
              setPhotos(updatedPhotos);
              await AsyncStorage.setItem('photos', JSON.stringify(updatedPhotos));

              // Try to delete from backend if online
              if (photoId) {
                try {
                  await fetch(`${BACKEND_URL}/api/photos/${photoId}`, {
                    method: 'DELETE',
                  });
                } catch (error) {
                  console.log('Offline mode: Marked for deletion when online');
                }
              }
            } catch (error) {
              console.error('Error deleting photo:', error);
            }
          },
        },
      ]
    );
  };

  const PhotoCard = ({ photo, index }) => (
    <TouchableOpacity
      style={styles.photoCard}
      onPress={() => setSelectedPhoto(photo)}
    >
      <Image
        source={{ uri: `data:image/jpeg;base64,${photo.base64_data}` }}
        style={styles.photoImage}
        resizeMode="cover"
      />
      <View style={styles.photoOverlay}>
        <Text style={styles.photoDate}>
          {new Date(photo.timestamp).toLocaleDateString()}
        </Text>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => deletePhoto(photo.id, index)}
        >
          <Ionicons name="trash" size={18} color="#fff" />
        </TouchableOpacity>
      </View>
      {photo.activity && (
        <View style={styles.activityTag}>
          <Text style={styles.activityText}>{photo.activity}</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  const PhotoModal = ({ photo, onClose }) => {
    if (!photo) return null;

    return (
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Ionicons name="close" size={24} color={theme.primary} />
          </TouchableOpacity>
          <Image
            source={{ uri: `data:image/jpeg;base64,${photo.base64_data}` }}
            style={styles.modalImage}
            resizeMode="contain"
          />
          <View style={styles.modalInfo}>
            <Text style={styles.modalDate}>
              {new Date(photo.timestamp).toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </Text>
            {photo.activity && (
              <Text style={styles.modalActivity}>Activity: {photo.activity}</Text>
            )}
            {photo.notes && (
              <Text style={styles.modalNotes}>{photo.notes}</Text>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header Stats */}
        <View style={styles.header}>
          <Text style={styles.totalPhotos}>
            {photos.length} Photo{photos.length !== 1 ? 's' : ''} Captured
          </Text>
          <Text style={styles.subtitle}>Your Sydney memories</Text>
        </View>

        {/* Photo Grid */}
        {photos.length > 0 ? (
          <View style={styles.photoGrid}>
            {photos.map((photo, index) => (
              <PhotoCard key={index} photo={photo} index={index} />
            ))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="camera-outline" size={64} color={theme.tertiary} />
            <Text style={styles.emptyTitle}>No Photos Yet</Text>
            <Text style={styles.emptyText}>
              Start capturing your Sydney adventures!
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity style={styles.fab} onPress={takePhoto}>
        <Ionicons name="camera" size={28} color="#fff" />
      </TouchableOpacity>

      {/* Photo Modal */}
      {selectedPhoto && (
        <PhotoModal 
          photo={selectedPhoto} 
          onClose={() => setSelectedPhoto(null)} 
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  header: {
    padding: 20,
    paddingBottom: 10,
  },
  totalPhotos: {
    fontSize: 24,
    fontWeight: '700',
    color: theme.primary,
  },
  subtitle: {
    fontSize: 16,
    color: theme.textSecondary,
    marginTop: 4,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 15,
  },
  photoCard: {
    width: (width - 45) / 2,
    aspectRatio: 1,
    margin: 5,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: theme.surface,
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  photoDate: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  deleteButton: {
    padding: 4,
  },
  activityTag: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: theme.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  activityText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '500',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: theme.primary,
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: theme.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  fab: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  modalContent: {
    width: '90%',
    height: '80%',
    backgroundColor: theme.background,
    borderRadius: 16,
    overflow: 'hidden',
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 1001,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 20,
    padding: 8,
  },
  modalImage: {
    width: '100%',
    height: '70%',
  },
  modalInfo: {
    padding: 20,
  },
  modalDate: {
    fontSize: 18,
    fontWeight: '600',
    color: theme.primary,
    marginBottom: 8,
  },
  modalActivity: {
    fontSize: 14,
    color: theme.textSecondary,
    marginBottom: 8,
  },
  modalNotes: {
    fontSize: 16,
    color: theme.primary,
    lineHeight: 22,
  },
});