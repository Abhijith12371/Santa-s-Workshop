import { useSyncExternalStore } from "react";
import { getMouth, subscribeMouth, type MouthState } from "./speech";

/** Live lip-sync state for whoever is currently speaking (null when nobody is). */
export function useMouth(): MouthState {
  return useSyncExternalStore(subscribeMouth, getMouth, getMouth);
}
