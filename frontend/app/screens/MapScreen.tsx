import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  TextInput,
  Platform,
  Dimensions,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme } from '../index';

const { width, height } = Dimensions.get('window');
const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

// Sydney coordinates
const SYDNEY_REGION = {
  latitude: -33.8688,
  longitude: 151.2093,
  latitudeDelta: 0.0922,
  longitudeDelta: 0.0421,
};

export default function MapScreen() {
  const [currentLocation, setCurrentLocation] = useState(null);
  const [destination, setDestination] = useState('');
  const [transportOptions, setTransportOptions] = useState([]);
  const [showTransport, setShowTransport] = useState(false);
  const [mapRegion, setMapRegion] = useState(SYDNEY_REGION);
  const [landmarks, setLandmarks] = useState([]);

  useEffect(() => {
    getCurrentLocation();
    loadLandmarks();
  }, []);

  const getCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location Permission', 'Location access is needed for navigation');
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      setCurrentLocation(location.coords);
      
      // Update map region to current location
      setMapRegion({
        ...mapRegion,
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
    } catch (error) {
      console.error('Error getting location:', error);
    }
  };

  const loadLandmarks = () => {
    // Sydney popular landmarks and attractions
    const sydneyLandmarks = [
      {
        id: 1,
        title: 'Sydney Opera House',
        coordinate: { latitude: -33.8568, longitude: 151.2153 },
        description: 'Iconic performing arts venue',
      },
      {
        id: 2,
        title: 'Sydney Harbour Bridge',
        coordinate: { latitude: -33.8523, longitude: 151.2108 },
        description: 'Famous steel arch bridge',
      },
      {
        id: 3,
        title: 'Bondi Beach',
        coordinate: { latitude: -33.8915, longitude: 151.2767 },
        description: 'Popular surfing beach',
      },
      {
        id: 4,
        title: 'Circular Quay',
        coordinate: { latitude: -33.8616, longitude: 151.2111 },
        description: 'Harbor and transport hub',
      },
      {
        id: 5,
        title: 'Darling Harbour',
        coordinate: { latitude: -33.8737, longitude: 151.1989 },
        description: 'Entertainment and shopping precinct',
      },
      {
        id: 6,
        title: 'The Rocks',
        coordinate: { latitude: -33.8599, longitude: 151.2090 },
        description: 'Historic area with markets and pubs',
      },
    ];
    setLandmarks(sydneyLandmarks);
  };

  const searchTransport = async () => {
    if (!destination.trim()) {
      Alert.alert('Enter Destination', 'Please enter a destination to search for transport options');
      return;
    }

    try {
      setShowTransport(true);
      
      // For demo, we'll use mock data. In production, integrate with real transport API
      const mockOptions = [
        {
          type: 'Train',
          route: 'T1 Western Line',
          duration: '25 minutes',
          cost: '$4.20',
          walking: '5 min walk to Central Station',
          details: 'Fastest option during peak hours',
        },
        {
          type: 'Bus',
          route: '380, 382 Bus Routes',
          duration: '35 minutes',
          cost: '$3.80',
          walking: '3 min walk to bus stop',
          details: 'Most frequent service',
        },
        {
          type: 'Ferry',
          route: 'Circular Quay Ferry',
          duration: '20 minutes',
          cost: '$6.50',
          walking: '8 min walk to wharf',
          details: 'Scenic harbour route',
        },
      ];

      // Try to get real data from backend
      try {
        const response = await fetch(
          `${BACKEND_URL}/api/transport/current-location/${encodeURIComponent(destination)}`
        );
        if (response.ok) {
          const data = await response.json();
          setTransportOptions(data.options || mockOptions);
        } else {
          setTransportOptions(mockOptions);
        }
      } catch (error) {
        console.log('Using offline transport data');
        setTransportOptions(mockOptions);
      }
    } catch (error) {
      console.error('Error searching transport:', error);
      Alert.alert('Error', 'Failed to search transport options');
    }
  };

  const selectLandmark = (landmark) => {
    setDestination(landmark.title);
    setMapRegion({
      ...mapRegion,
      latitude: landmark.coordinate.latitude,
      longitude: landmark.coordinate.longitude,
    });
  };

  const TransportOption = ({ option }) => (
    <View style={styles.transportCard}>
      <View style={styles.transportHeader}>
        <View style={styles.transportType}>
          <Ionicons 
            name={
              option.type === 'Train' ? 'train' :
              option.type === 'Bus' ? 'bus' :
              option.type === 'Ferry' ? 'boat' : 'car'
            } 
            size={24} 
            color={theme.primary} 
          />
          <Text style={styles.transportTypeText}>{option.type}</Text>
        </View>
        <View style={styles.transportCost}>
          <Text style={styles.costText}>{option.cost}</Text>
        </View>
      </View>
      
      <Text style={styles.routeText}>{option.route}</Text>
      
      <View style={styles.transportDetails}>
        <View style={styles.detailItem}>
          <Ionicons name="time" size={16} color={theme.textSecondary} />
          <Text style={styles.detailText}>{option.duration}</Text>
        </View>
        <View style={styles.detailItem}>
          <Ionicons name="walk" size={16} color={theme.textSecondary} />
          <Text style={styles.detailText}>{option.walking}</Text>
        </View>
      </View>
      
      <Text style={styles.transportNotes}>{option.details}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Map */}
      <MapView
        style={styles.map}
        region={mapRegion}
        onRegionChangeComplete={setMapRegion}
        showsUserLocation={true}
        showsMyLocationButton={true}
      >
        {/* Landmarks */}
        {landmarks.map((landmark) => (
          <Marker
            key={landmark.id}
            coordinate={landmark.coordinate}
            title={landmark.title}
            description={landmark.description}
            pinColor={theme.primary}
          />
        ))}
      </MapView>

      {/* Search Panel */}
      <View style={styles.searchPanel}>
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Where do you want to go?"
            value={destination}
            onChangeText={setDestination}
            onSubmitEditing={searchTransport}
          />
          <TouchableOpacity style={styles.searchButton} onPress={searchTransport}>
            <Ionicons name="search" size={20} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Quick Landmarks */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.landmarkScroll}>
          {landmarks.slice(0, 4).map((landmark) => (
            <TouchableOpacity
              key={landmark.id}
              style={styles.landmarkChip}
              onPress={() => selectLandmark(landmark)}
            >
              <Text style={styles.landmarkText}>{landmark.title}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Transport Options */}
      {showTransport && transportOptions.length > 0 && (
        <View style={styles.transportPanel}>
          <View style={styles.transportHeader}>
            <Text style={styles.transportTitle}>Transport to {destination}</Text>
            <TouchableOpacity onPress={() => setShowTransport(false)}>
              <Ionicons name="close" size={24} color={theme.primary} />
            </TouchableOpacity>
          </View>
          <ScrollView>
            {transportOptions.map((option, index) => (
              <TransportOption key={index} option={option} />
            ))}
          </ScrollView>
        </View>
      )}

      {/* Location Button */}
      <TouchableOpacity style={styles.locationButton} onPress={getCurrentLocation}>
        <Ionicons name="locate" size={24} color={theme.primary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  map: {
    flex: 1,
  },
  searchPanel: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    backgroundColor: theme.background,
    borderRadius: 12,
    padding: 16,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    backgroundColor: theme.surface,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: theme.primary,
    marginRight: 12,
  },
  searchButton: {
    backgroundColor: theme.primary,
    borderRadius: 8,
    padding: 12,
  },
  landmarkScroll: {
    flexDirection: 'row',
  },
  landmarkChip: {
    backgroundColor: theme.surface,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
  },
  landmarkText: {
    fontSize: 12,
    color: theme.primary,
    fontWeight: '500',
  },
  transportPanel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: theme.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: height * 0.6,
    elevation: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  transportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  transportTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: theme.primary,
    flex: 1,
  },
  transportCard: {
    backgroundColor: theme.surface,
    margin: 16,
    marginTop: 8,
    padding: 16,
    borderRadius: 12,
  },
  transportType: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  transportTypeText: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.primary,
    marginLeft: 8,
  },
  transportCost: {
    backgroundColor: theme.primary,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  costText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  routeText: {
    fontSize: 14,
    color: theme.textSecondary,
    marginTop: 8,
    marginBottom: 12,
  },
  transportDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailText: {
    fontSize: 12,
    color: theme.textSecondary,
    marginLeft: 4,
  },
  transportNotes: {
    fontSize: 12,
    color: theme.tertiary,
    fontStyle: 'italic',
  },
  locationButton: {
    position: 'absolute',
    bottom: 120,
    right: 20,
    backgroundColor: theme.background,
    borderRadius: 24,
    padding: 12,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
});