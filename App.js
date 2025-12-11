import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  Button,
  Alert,
  Vibration,
  TextInput,
  KeyboardAvoidingView,
} from "react-native";
import MapView, { Marker } from "react-native-maps";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { GooglePlacesAutocomplete } from "react-native-google-places-autocomplete";
import { GOOGLE_MAPS_API_KEY } from "./config";

// Notification setup
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export default function App() {
  const [currentLocation, setCurrentLocation] = useState(null);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [reminders, setReminders] = useState([]);
  const [range, setRange] = useState("1000"); // default 1km

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission denied", "Location permission required");
        return;
      }
      let location = await Location.getCurrentPositionAsync({});
      setCurrentLocation(location.coords);
      loadReminders();
    })();
  }, []);

  const loadReminders = async () => {
    const saved = await AsyncStorage.getItem("reminders");
    if (saved) setReminders(JSON.parse(saved));
  };

  const saveReminders = async (data) => {
    await AsyncStorage.setItem("reminders", JSON.stringify(data));
  };

  // Set reminder
  const handleSetReminder = async () => {
    if (!selectedLocation) {
      Alert.alert("Error", "Please select a location first");
      return;
    }

    const newReminder = {
      location: selectedLocation,
      range: parseFloat(range),
    };

    const updatedReminders = [...reminders, newReminder];
    setReminders(updatedReminders);
    await saveReminders(updatedReminders);

    Alert.alert("✅ Reminder Set", "You’ll be notified near this location");
  };

  // Distance formula
  const getDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371e3; // metres
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) ** 2 +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  };

  // Check position every few seconds
  useEffect(() => {
    const interval = setInterval(async () => {
      if (reminders.length === 0) return;
      let location = await Location.getCurrentPositionAsync({});
      setCurrentLocation(location.coords);

      reminders.forEach((rem) => {
        const distance = getDistance(
          rem.location.latitude,
          rem.location.longitude,
          location.coords.latitude,
          location.coords.longitude
        );

        if (distance < rem.range) {
          triggerAlarm(rem);
        }
      });
    }, 10000); // every 10 seconds

    return () => clearInterval(interval);
  }, [reminders]);

  // Trigger alarm
  const triggerAlarm = async (reminder) => {
    Vibration.vibrate(4000);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "📍 You’ve reached your reminder location!",
        body: "Your destination is nearby.",
        sound: "default",
      },
      trigger: null,
    });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }}>
      <View style={styles.container}>
        <Text style={styles.title}>📱 Pocket Reminder</Text>

        <GooglePlacesAutocomplete
          placeholder="Search for a place..."
          fetchDetails={true}
          onPress={(data, details = null) => {
            const loc = details.geometry.location;
            setSelectedLocation({
              latitude: loc.lat,
              longitude: loc.lng,
              name: data.description,
            });
          }}
          query={{
            key: GOOGLE_MAPS_API_KEY,
            language: "en",
          }}
          styles={{
            container: { flex: 0, marginHorizontal: 10, zIndex: 1 },
            textInput: {
              height: 44,
              borderColor: "#ccc",
              borderWidth: 1,
              borderRadius: 8,
              paddingHorizontal: 10,
            },
          }}
        />

        <View style={styles.rangeContainer}>
          <TextInput
            style={styles.rangeInput}
            placeholder="Enter range (meters)"
            keyboardType="numeric"
            value={range}
            onChangeText={setRange}
          />
          <Button title="Set Reminder" onPress={handleSetReminder} color="#2E8B57" />
        </View>

        {currentLocation && (
          <MapView
            style={styles.map}
            region={{
              latitude: selectedLocation
                ? selectedLocation.latitude
                : currentLocation.latitude,
              longitude: selectedLocation
                ? selectedLocation.longitude
                : currentLocation.longitude,
              latitudeDelta: 0.08,
              longitudeDelta: 0.08,
            }}
          >
            <Marker
              coordinate={
                selectedLocation
                  ? selectedLocation
                  : currentLocation
              }
              title={
                selectedLocation ? selectedLocation.name : "Current Location"
              }
              pinColor={selectedLocation ? "red" : "blue"}
            />
          </MapView>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
    marginTop: 20,
  },
  map: {
    flex: 1,
    marginTop: 10,
  },
  rangeContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    margin: 10,
  },
  rangeInput: {
    width: "50%",
    borderColor: "#aaa",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
  },
});
