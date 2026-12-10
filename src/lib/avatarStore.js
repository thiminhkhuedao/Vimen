// src/lib/avatarStore.js
//
// Garde en mémoire la dernière photo de profil choisie pendant cette session, pour que TOUS les écrans
// (Accueil, Plus, Réglages) l'affichent tout de suite. Chaque écran charge son propre exemplaire du profil :
// sans ce petit partage, l'Accueil et « Plus » gardaient l'ancienne photo après un changement dans Réglages.
// Au prochain lancement de l'app, c'est la valeur enregistrée dans la base qui fait foi.

import { useEffect, useState } from "react";

let overrideProfileId = null;
let overrideUrl;              // undefined = aucun changement fait pendant cette session ; "" = photo supprimée
const listeners = new Set();

export function setAvatarOverride(profileId, url) {
  overrideProfileId = profileId;
  overrideUrl = url;
  listeners.forEach((fn) => fn());
}

// Renvoie la photo à afficher : celle changée pendant la session si elle concerne ce profil, sinon celle du profil chargé.
export function useAvatarUrl(profileUrl, profileId) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const fn = () => setTick((n) => n + 1);
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }, []);
  return overrideUrl !== undefined && overrideProfileId && overrideProfileId === profileId ? overrideUrl : profileUrl;
}