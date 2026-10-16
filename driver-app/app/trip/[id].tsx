import React from "react";
import { useLocalSearchParams } from "expo-router";
import TripDetailsScreen from "../../src/screens/trips/TripDetailsScreen";

export default function TripDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <TripDetailsScreen tripId={id} />;
}
