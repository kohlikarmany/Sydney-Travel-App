import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  RefreshControl,
  Modal,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { theme } from '../theme';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function PlannerScreen() {
  const [travelPlan, setTravelPlan] = useState(null);
  const [activities, setActivities] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingActivity, setEditingActivity] = useState(null);
  
  // Form state
  const [activityForm, setActivityForm] = useState({
    title: '',
    location: '',
    date: new Date(),
    time: '',
    notes: '',
  });
  const [showDatePicker, setShowDatePicker] = useState(false);

  useEffect(() => {
    loadTravelPlan();
  }, []);

  const loadTravelPlan = async () => {
    try {
      // Load from local storage first (offline capability)
      const storedPlan = await AsyncStorage.getItem('travelPlan');
      if (storedPlan) {
        const plan = JSON.parse(storedPlan);
        setTravelPlan(plan);
        setActivities(plan.activities || []);
      }

      // Try to sync with backend
      try {
        const response = await fetch(`${BACKEND_URL}/api/travel-plans`);
        if (response.ok) {
          const plans = await response.json();
          if (plans.length > 0) {
            const latestPlan = plans[0];
            setTravelPlan(latestPlan);
            setActivities(latestPlan.activities || []);
            await AsyncStorage.setItem('travelPlan', JSON.stringify(latestPlan));
          }
        }
      } catch (error) {
        console.log('Offline mode: Using locally stored plan');
      }
    } catch (error) {
      console.error('Error loading travel plan:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadTravelPlan();
    setRefreshing(false);
  };

  const createInitialPlan = async () => {
    const initialPlan = {
      id: `plan_${Date.now()}`,
      title: 'Sydney Adventure',
      start_date: new Date().toISOString(),
      end_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days
      activities: [],
      created_at: new Date().toISOString(),
    };

    setTravelPlan(initialPlan);
    await AsyncStorage.setItem('travelPlan', JSON.stringify(initialPlan));

    // Try to save to backend
    try {
      await fetch(`${BACKEND_URL}/api/travel-plans`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(initialPlan),
      });
    } catch (error) {
      console.log('Plan saved locally, will sync later');
    }
  };

  const openAddModal = () => {
    setActivityForm({
      title: '',
      location: '',
      date: new Date(),
      time: '',
      notes: '',
    });
    setEditingActivity(null);
    setShowAddModal(true);
  };

  const editActivity = (activity, index) => {
    setActivityForm({
      title: activity.title,
      location: activity.location,
      date: new Date(activity.date),
      time: activity.time || '',
      notes: activity.notes || '',
    });
    setEditingActivity(index);
    setShowAddModal(true);
  };

  const saveActivity = async () => {
    if (!activityForm.title.trim() || !activityForm.location.trim()) {
      Alert.alert('Missing Information', 'Please enter both title and location.');
      return;
    }

    const newActivity = {
      id: `activity_${Date.now()}`,
      title: activityForm.title.trim(),
      location: activityForm.location.trim(),
      date: activityForm.date.toISOString(),
      time: activityForm.time.trim(),
      notes: activityForm.notes.trim(),
    };

    try {
      let updatedActivities;
      if (editingActivity !== null) {
        // Edit existing activity
        updatedActivities = [...activities];
        updatedActivities[editingActivity] = newActivity;
      } else {
        // Add new activity
        updatedActivities = [...activities, newActivity];
      }

      // Sort activities by date
      updatedActivities.sort((a, b) => new Date(a.date) - new Date(b.date));

      setActivities(updatedActivities);

      // Update travel plan
      const updatedPlan = { ...travelPlan, activities: updatedActivities };
      setTravelPlan(updatedPlan);
      await AsyncStorage.setItem('travelPlan', JSON.stringify(updatedPlan));

      // Try to sync with backend
      try {
        if (travelPlan.id) {
          await fetch(`${BACKEND_URL}/api/travel-plans/${travelPlan.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedPlan),
          });
        }
      } catch (error) {
        console.log('Changes saved locally, will sync later');
      }

      setShowAddModal(false);
    } catch (error) {
      console.error('Error saving activity:', error);
      Alert.alert('Error', 'Failed to save activity. Please try again.');
    }
  };

  const deleteActivity = (index) => {
    Alert.alert(
      'Delete Activity',
      'Are you sure you want to delete this activity?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const updatedActivities = activities.filter((_, i) => i !== index);
              setActivities(updatedActivities);

              const updatedPlan = { ...travelPlan, activities: updatedActivities };
              setTravelPlan(updatedPlan);
              await AsyncStorage.setItem('travelPlan', JSON.stringify(updatedPlan));

              // Try to sync with backend
              try {
                if (travelPlan.id) {
                  await fetch(`${BACKEND_URL}/api/travel-plans/${travelPlan.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(updatedPlan),
                  });
                }
              } catch (error) {
                console.log('Changes saved locally, will sync later');
              }
            } catch (error) {
              console.error('Error deleting activity:', error);
            }
          },
        },
      ]
    );
  };

  const ActivityCard = ({ activity, index }) => {
    const activityDate = new Date(activity.date);
    const isToday = activityDate.toDateString() === new Date().toDateString();
    const isPast = activityDate < new Date() && !isToday;

    return (
      <TouchableOpacity
        style={[
          styles.activityCard,
          isToday && styles.todayCard,
          isPast && styles.pastCard,
        ]}
        onPress={() => editActivity(activity, index)}
      >
        <View style={styles.activityHeader}>
          <View style={styles.activityDate}>
            <Text style={styles.dateText}>
              {activityDate.toLocaleDateString('en-US', { 
                month: 'short', 
                day: 'numeric' 
              })}
            </Text>
            {activity.time && (
              <Text style={styles.timeText}>{activity.time}</Text>
            )}
          </View>
          
          <View style={styles.activityContent}>
            <Text style={[styles.activityTitle, isPast && styles.pastText]}>
              {activity.title}
            </Text>
            <View style={styles.locationRow}>
              <Ionicons name="location" size={14} color={theme.textSecondary} />
              <Text style={[styles.activityLocation, isPast && styles.pastText]}>
                {activity.location}
              </Text>
            </View>
            {activity.notes && (
              <Text style={[styles.activityNotes, isPast && styles.pastText]}>
                {activity.notes}
              </Text>
            )}
          </View>

          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => deleteActivity(index)}
          >
            <Ionicons name="trash-outline" size={20} color={theme.error} />
          </TouchableOpacity>
        </View>

        {isToday && (
          <View style={styles.todayBadge}>
            <Text style={styles.todayBadgeText}>Today</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const AddActivityModal = () => (
    <Modal
      visible={showAddModal}
      animationType="slide"
      presentationStyle="pageSheet"
    >
      <View style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={() => setShowAddModal(false)}>
            <Text style={styles.cancelButton}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.modalTitle}>
            {editingActivity !== null ? 'Edit Activity' : 'Add Activity'}
          </Text>
          <TouchableOpacity onPress={saveActivity}>
            <Text style={styles.saveButton}>Save</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.modalContent}>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Activity Title *</Text>
            <TextInput
              style={styles.input}
              value={activityForm.title}
              onChangeText={(text) => setActivityForm({ ...activityForm, title: text })}
              placeholder="e.g., Visit Sydney Opera House"
              placeholderTextColor={theme.textSecondary}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Location *</Text>
            <TextInput
              style={styles.input}
              value={activityForm.location}
              onChangeText={(text) => setActivityForm({ ...activityForm, location: text })}
              placeholder="e.g., Bennelong Point, Sydney"
              placeholderTextColor={theme.textSecondary}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Date</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setShowDatePicker(true)}
            >
              <Text style={styles.dateButtonText}>
                {activityForm.date.toLocaleDateString('en-US', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </Text>
              <Ionicons name="calendar" size={20} color={theme.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Time (Optional)</Text>
            <TextInput
              style={styles.input}
              value={activityForm.time}
              onChangeText={(text) => setActivityForm({ ...activityForm, time: text })}
              placeholder="e.g., 10:00 AM"
              placeholderTextColor={theme.textSecondary}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Notes (Optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={activityForm.notes}
              onChangeText={(text) => setActivityForm({ ...activityForm, notes: text })}
              placeholder="Additional information, reminders, etc."
              placeholderTextColor={theme.textSecondary}
              multiline
              numberOfLines={3}
            />
          </View>
        </ScrollView>

        {showDatePicker && (
          <DateTimePicker
            value={activityForm.date}
            mode="date"
            display="default"
            onChange={(event, selectedDate) => {
              setShowDatePicker(Platform.OS === 'ios');
              if (selectedDate) {
                setActivityForm({ ...activityForm, date: selectedDate });
              }
            }}
          />
        )}
      </View>
    </Modal>
  );

  if (!travelPlan) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="map-outline" size={64} color={theme.tertiary} />
        <Text style={styles.emptyTitle}>No Travel Plan Yet</Text>
        <Text style={styles.emptyText}>
          Create your Sydney travel plan to organize your activities and make the most of your visit.
        </Text>
        <TouchableOpacity style={styles.createButton} onPress={createInitialPlan}>
          <Ionicons name="add" size={24} color="#fff" />
          <Text style={styles.createButtonText}>Create Travel Plan</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Plan Header */}
        <View style={styles.header}>
          <Text style={styles.planTitle}>{travelPlan.title}</Text>
          <Text style={styles.planDates}>
            {new Date(travelPlan.start_date).toLocaleDateString()} - {new Date(travelPlan.end_date).toLocaleDateString()}
          </Text>
          <Text style={styles.activitiesCount}>
            {activities.length} activit{activities.length !== 1 ? 'ies' : 'y'} planned
          </Text>
        </View>

        {/* Activities */}
        {activities.length > 0 ? (
          <View style={styles.activitiesContainer}>
            {activities.map((activity, index) => (
              <ActivityCard key={index} activity={activity} index={index} />
            ))}
          </View>
        ) : (
          <View style={styles.noActivitiesContainer}>
            <Ionicons name="calendar-outline" size={48} color={theme.tertiary} />
            <Text style={styles.noActivitiesText}>No activities planned yet</Text>
            <Text style={styles.noActivitiesSubtext}>
              Add your first activity to get started
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity style={styles.fab} onPress={openAddModal}>
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>

      {/* Add/Edit Activity Modal */}
      <AddActivityModal />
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
    backgroundColor: theme.surface,
  },
  planTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: theme.primary,
    marginBottom: 4,
  },
  planDates: {
    fontSize: 16,
    color: theme.textSecondary,
    marginBottom: 8,
  },
  activitiesCount: {
    fontSize: 14,
    color: theme.tertiary,
  },
  activitiesContainer: {
    padding: 16,
  },
  activityCard: {
    backgroundColor: theme.background,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: theme.border,
    overflow: 'hidden',
  },
  todayCard: {
    borderColor: theme.success,
    borderWidth: 2,
  },
  pastCard: {
    opacity: 0.6,
  },
  activityHeader: {
    flexDirection: 'row',
    padding: 16,
  },
  activityDate: {
    alignItems: 'center',
    marginRight: 16,
    minWidth: 60,
  },
  dateText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.primary,
    textAlign: 'center',
  },
  timeText: {
    fontSize: 12,
    color: theme.textSecondary,
    marginTop: 2,
  },
  activityContent: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.primary,
    marginBottom: 4,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  activityLocation: {
    fontSize: 14,
    color: theme.textSecondary,
    marginLeft: 4,
  },
  activityNotes: {
    fontSize: 12,
    color: theme.tertiary,
    fontStyle: 'italic',
  },
  pastText: {
    color: theme.tertiary,
  },
  deleteButton: {
    padding: 8,
  },
  todayBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: theme.success,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  todayBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  noActivitiesContainer: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  noActivitiesText: {
    fontSize: 18,
    fontWeight: '600',
    color: theme.primary,
    marginTop: 16,
    marginBottom: 8,
  },
  noActivitiesSubtext: {
    fontSize: 14,
    color: theme.textSecondary,
    textAlign: 'center',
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
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: theme.primary,
    marginTop: 20,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 16,
    color: theme.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 30,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
  },
  createButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: theme.background,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  cancelButton: {
    color: theme.error,
    fontSize: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: theme.primary,
  },
  saveButton: {
    color: theme.primary,
    fontSize: 16,
    fontWeight: '600',
  },
  modalContent: {
    flex: 1,
    paddingHorizontal: 20,
  },
  formGroup: {
    marginVertical: 16,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.primary,
    marginBottom: 8,
  },
  input: {
    backgroundColor: theme.surface,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: theme.primary,
    borderWidth: 1,
    borderColor: theme.border,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  dateButton: {
    backgroundColor: theme.surface,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: theme.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateButtonText: {
    fontSize: 16,
    color: theme.primary,
  },
});