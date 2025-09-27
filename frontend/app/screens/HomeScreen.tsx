import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme } from '../theme';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function HomeScreen({ navigation }) {
  const [todaysActivities, setTodaysActivities] = useState([]);
  const [weatherInfo, setWeatherInfo] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [quickStats, setQuickStats] = useState({
    photosToday: 0,
    planItems: 0,
    lastChat: null,
  });

  useEffect(() => {
    loadHomeData();
  }, []);

  const loadHomeData = async () => {
    try {
      // Load today's activities from planner
      const storedPlan = await AsyncStorage.getItem('travelPlan');
      const today = new Date().toDateString();
      
      if (storedPlan) {
        const plan = JSON.parse(storedPlan);
        const todayActivities = plan.activities?.filter(activity => 
          new Date(activity.date).toDateString() === today
        ) || [];
        setTodaysActivities(todayActivities);
        setQuickStats(prev => ({ ...prev, planItems: plan.activities?.length || 0 }));
      }

      // Load quick stats
      const photos = await AsyncStorage.getItem('photos');
      if (photos) {
        const photoList = JSON.parse(photos);
        const todayPhotos = photoList.filter(photo => 
          new Date(photo.timestamp).toDateString() === today
        );
        setQuickStats(prev => ({ ...prev, photosToday: todayPhotos.length }));
      }

      const lastChat = await AsyncStorage.getItem('lastChatMessage');
      if (lastChat) {
        setQuickStats(prev => ({ ...prev, lastChat: JSON.parse(lastChat) }));
      }
    } catch (error) {
      console.error('Error loading home data:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHomeData();
    setRefreshing(false);
  };

  const navigateToSection = (section) => {
    navigation.navigate(section);
  };

  const QuickActionCard = ({ icon, title, subtitle, onPress, color = theme.primary }) => (
    <TouchableOpacity style={[styles.quickActionCard, { borderLeftColor: color }]} onPress={onPress}>
      <View style={styles.cardContent}>
        <Ionicons name={icon} size={24} color={color} style={styles.cardIcon} />
        <View style={styles.cardText}>
          <Text style={styles.cardTitle}>{title}</Text>
          <Text style={styles.cardSubtitle}>{subtitle}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={theme.tertiary} />
      </View>
    </TouchableOpacity>
  );

  const ActivityCard = ({ activity }) => (
    <View style={styles.activityCard}>
      <View style={styles.activityTime}>
        <Text style={styles.timeText}>{activity.time || '9:00 AM'}</Text>
      </View>
      <View style={styles.activityContent}>
        <Text style={styles.activityTitle}>{activity.title || activity.name}</Text>
        <Text style={styles.activityLocation}>{activity.location}</Text>
        {activity.notes && (
          <Text style={styles.activityNotes}>{activity.notes}</Text>
        )}
      </View>
    </View>
  );

  return (
    <ScrollView 
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Welcome Header */}
      <View style={styles.header}>
        <Text style={styles.welcomeText}>Good Morning!</Text>
        <Text style={styles.subText}>Ready to explore Sydney today?</Text>
      </View>

      {/* Quick Stats */}
      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{quickStats.photosToday}</Text>
          <Text style={styles.statLabel}>Photos Today</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{quickStats.planItems}</Text>
          <Text style={styles.statLabel}>Plan Items</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{todaysActivities.length}</Text>
          <Text style={styles.statLabel}>Today's Plans</Text>
        </View>
      </View>

      {/* Today's Activities */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Today's Activities</Text>
        {todaysActivities.length > 0 ? (
          todaysActivities.map((activity, index) => (
            <ActivityCard key={index} activity={activity} />
          ))
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={48} color={theme.tertiary} />
            <Text style={styles.emptyText}>No activities planned for today</Text>
            <TouchableOpacity 
              style={styles.addButton}
              onPress={() => navigateToSection('Planner')}
            >
              <Text style={styles.addButtonText}>Add Activities</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        
        <QuickActionCard
          icon="camera"
          title="Take Photo"
          subtitle="Capture and organize your memories"
          onPress={() => navigateToSection('Photos')}
          color={theme.success}
        />
        
        <QuickActionCard
          icon="map"
          title="Navigate"
          subtitle="Get directions to your next destination"
          onPress={() => navigateToSection('Map')}
          color="#2196F3"
        />
        
        <QuickActionCard
          icon="chatbubble"
          title="Ask Assistant"
          subtitle="Get travel tips and recommendations"
          onPress={() => navigateToSection('Assistant')}
          color="#FF9800"
        />
        
        <QuickActionCard
          icon="calendar"
          title="View Plan"
          subtitle="See your complete travel itinerary"
          onPress={() => navigateToSection('Planner')}
          color="#9C27B0"
        />
      </View>

      {/* Travel Tips */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Today's Tip</Text>
        <View style={styles.tipCard}>
          <Ionicons name="bulb" size={24} color="#FF9800" style={styles.tipIcon} />
          <View style={styles.tipContent}>
            <Text style={styles.tipText}>
              Use the Opal card for public transport in Sydney. It's the most convenient and cost-effective way to travel on buses, trains, and ferries.
            </Text>
          </View>
        </View>
      </View>
    </ScrollView>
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
  welcomeText: {
    fontSize: 28,
    fontWeight: '700',
    color: theme.primary,
    marginBottom: 4,
  },
  subText: {
    fontSize: 16,
    color: theme.textSecondary,
  },
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: theme.surface,
    marginHorizontal: 20,
    marginVertical: 10,
    borderRadius: 12,
    padding: 20,
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
    color: theme.primary,
  },
  statLabel: {
    fontSize: 12,
    color: theme.textSecondary,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    backgroundColor: theme.border,
    marginHorizontal: 10,
  },
  section: {
    marginHorizontal: 20,
    marginVertical: 15,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: theme.primary,
    marginBottom: 12,
  },
  quickActionCard: {
    backgroundColor: theme.background,
    borderRadius: 12,
    marginVertical: 6,
    borderLeftWidth: 4,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  cardIcon: {
    marginRight: 12,
  },
  cardText: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.primary,
  },
  cardSubtitle: {
    fontSize: 14,
    color: theme.textSecondary,
    marginTop: 2,
  },
  activityCard: {
    flexDirection: 'row',
    backgroundColor: theme.background,
    borderRadius: 12,
    marginVertical: 6,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.border,
  },
  activityTime: {
    marginRight: 12,
    alignItems: 'center',
    minWidth: 60,
  },
  timeText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.primary,
  },
  activityContent: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.primary,
  },
  activityLocation: {
    fontSize: 14,
    color: theme.textSecondary,
    marginTop: 2,
  },
  activityNotes: {
    fontSize: 12,
    color: theme.tertiary,
    marginTop: 4,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    color: theme.textSecondary,
    marginTop: 12,
    marginBottom: 20,
  },
  addButton: {
    backgroundColor: theme.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  addButtonText: {
    color: theme.background,
    fontSize: 14,
    fontWeight: '600',
  },
  tipCard: {
    flexDirection: 'row',
    backgroundColor: '#FFF9E6',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FFE082',
  },
  tipIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  tipContent: {
    flex: 1,
  },
  tipText: {
    fontSize: 14,
    color: '#F57C00',
    lineHeight: 20,
  },
});