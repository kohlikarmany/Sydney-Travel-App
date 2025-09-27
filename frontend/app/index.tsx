import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  StatusBar,
  SafeAreaView,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

// Import screens
import HomeScreen from './screens/HomeScreen';
import PhotoJournalScreen from './screens/PhotoJournalScreen';
import MapScreen from './screens/MapScreen';
import PlannerScreen from './screens/PlannerScreen';
import ChatScreen from './screens/ChatScreen';

// Theme colors (black/white/grey as requested)
export const theme = {
  primary: '#000000',
  secondary: '#4A4A4A',
  tertiary: '#8E8E8E',
  background: '#FFFFFF',
  surface: '#F5F5F5',
  text: '#000000',
  textSecondary: '#6B6B6B',
  border: '#E0E0E0',
  success: '#4CAF50',
  error: '#F44336',
};

const Tab = createBottomTabNavigator();

export default function Index() {
  const [location, setLocation] = useState(null);
  const [locationPermission, setLocationPermission] = useState(null);

  useEffect(() => {
    requestLocationPermission();
  }, []);

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setLocationPermission(status === 'granted');
      
      if (status === 'granted') {
        const currentLocation = await Location.getCurrentPositionAsync({});
        setLocation(currentLocation);
        // Store location for offline use
        await AsyncStorage.setItem('lastKnownLocation', JSON.stringify(currentLocation));
      } else {
        Alert.alert(
          'Location Permission',
          'Location access is needed for navigation and photo organization. You can enable it later in settings.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Error requesting location permission:', error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar 
        barStyle={Platform.OS === 'ios' ? 'dark-content' : 'dark-content'} 
        backgroundColor={theme.background}
      />
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={({ route }) => ({
            tabBarIcon: ({ focused, color, size }) => {
              let iconName;

              if (route.name === 'Home') {
                iconName = focused ? 'home' : 'home-outline';
              } else if (route.name === 'Photos') {
                iconName = focused ? 'camera' : 'camera-outline';
              } else if (route.name === 'Map') {
                iconName = focused ? 'map' : 'map-outline';
              } else if (route.name === 'Planner') {
                iconName = focused ? 'calendar' : 'calendar-outline';
              } else if (route.name === 'Assistant') {
                iconName = focused ? 'chatbubble' : 'chatbubble-outline';
              }

              return <Ionicons name={iconName} size={28} color={color} />;
            },
            tabBarActiveTintColor: theme.primary,
            tabBarInactiveTintColor: theme.tertiary,
            tabBarStyle: {
              backgroundColor: theme.background,
              borderTopColor: theme.border,
              borderTopWidth: 1,
              paddingBottom: Platform.OS === 'ios' ? 20 : 10,
              paddingTop: 10,
              height: Platform.OS === 'ios' ? 85 : 65,
            },
            tabBarLabelStyle: {
              fontSize: 12,
              fontWeight: '500',
            },
            headerStyle: {
              backgroundColor: theme.background,
              borderBottomColor: theme.border,
              borderBottomWidth: 1,
            },
            headerTintColor: theme.primary,
            headerTitleStyle: {
              fontSize: 18,
              fontWeight: '600',
            },
          })}
        >
          <Tab.Screen 
            name="Home" 
            component={HomeScreen} 
            options={{
              headerTitle: 'Sydney Travel Companion',
              headerTitleStyle: { fontSize: 16, fontWeight: '600' }
            }}
          />
          <Tab.Screen 
            name="Photos" 
            component={PhotoJournalScreen}
            options={{
              headerTitle: 'Photo Journal'
            }}
          />
          <Tab.Screen 
            name="Map" 
            component={MapScreen}
            options={{
              headerTitle: 'Navigation & Maps'
            }}
          />
          <Tab.Screen 
            name="Planner" 
            component={PlannerScreen}
            options={{
              headerTitle: 'Travel Planner'
            }}
          />
          <Tab.Screen 
            name="Assistant" 
            component={ChatScreen}
            options={{
              headerTitle: 'Travel Assistant'
            }}
          />
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
});