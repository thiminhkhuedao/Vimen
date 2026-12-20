// src/lib/welcome.js

import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "vimen_welcome_seen_v1";
let cache = null; 

export async function loadWelcomeSeen() {
  if (cache !== null) return cache;
  try {
    cache = (await AsyncStorage.getItem(KEY)) === "1";
  } catch {
    cache = true; 
  }
  return cache;
}

export function peekWelcomeSeen() {
  return cache;
}

export async function markWelcomeSeen() {
  cache = true;
  try {
    await AsyncStorage.setItem(KEY, "1");
  } catch {
  }
}