// src/lib/welcome.js

import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "vimen_welcome_seen_v1";
let cache = null; // null = pas encore lu, sinon true / false

export async function loadWelcomeSeen() {
  if (cache !== null) return cache;
  try {
    cache = (await AsyncStorage.getItem(KEY)) === "1";
  } catch {
    cache = true; // en cas d'erreur de lecture, on ne bloque pas l'utilisateur
  }
  return cache;
}

// Lecture immédiate : null tant que loadWelcomeSeen() n'a pas répondu.
export function peekWelcomeSeen() {
  return cache;
}

export async function markWelcomeSeen() {
  cache = true;
  try {
    await AsyncStorage.setItem(KEY, "1");
  } catch {
    // sans importance : au pire la bienvenue se réaffichera au prochain lancement
  }
}