import React from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

type ContactMapProps = {
  latitude: number;
  longitude: number;
};

export default function ContactMap({
  latitude,
  longitude,
}: ContactMapProps) {
  return (
    <MapView
      style={styles.map}
      initialRegion={{
        latitude,
        longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      }}
      pointerEvents="none"
    >
      <Marker
        coordinate={{ latitude, longitude }}
        title="Thoresen & Co., (Bangkok) Ltd."
        description="Orakarn Building, Bangkok"
      />
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
  },
});
