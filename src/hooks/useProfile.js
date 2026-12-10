// src/hooks/useProfile.js — Clerk auth (mobile)
import { useEffect, useState, useCallback } from "react";
import { useAuth, useUser } from "@clerk/clerk-expo";
import { getProfile, createProfile } from "../lib/db";
import { withTimeout } from "../lib/withTimeout";

const MAX_RETRIES = 2;

// Profil PARTAGÉ entre tous les écrans. Avant, chaque appel de useProfile() avait son propre état : changer la photo
// ou le nom dans Réglages ne mettait à jour que Réglages, et l'Accueil / « Plus » gardaient l'ancienne valeur
// (même en tirant l'écran pour actualiser, qui ne rechargeait pas le profil).
let cache = { userId: null, profile: null };
const listeners = new Set();
function publish(userId, profile) {
  cache = { userId, profile };
  listeners.forEach((fn) => fn());
}

export function useProfile() {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const userId = user?.id ?? null;

  // Départ : si un autre écran a déjà chargé ce profil, on le reprend tout de suite (pas de spinner)
  const [profile, setLocalProfile] = useState(() => (userId && cache.userId === userId ? cache.profile : null));
  const [loading, setLoading] = useState(() => !(userId && cache.userId === userId && cache.profile));
  const [error,   setError]   = useState(null);

  // Suit les changements publiés par les autres écrans (nouvelle photo, nouveau nom, chargement, etc.)
  useEffect(() => {
    const sync = () => setLocalProfile(userId && cache.userId === userId ? cache.profile : null);
    listeners.add(sync);
    sync();
    return () => { listeners.delete(sync); };
  }, [userId]);

  // Même API qu'avant (setProfile(objet) ou setProfile(fn)), mais la valeur est partagée avec tous les écrans
  const setProfile = useCallback((next) => {
    if (!userId) return;
    publish(userId, typeof next === "function" ? next(cache.profile) : next);
  }, [userId]);

  useEffect(() => {
    let cancelled = false;

    if (!isLoaded) return; // Clerk itself still initializing

    if (!isSignedIn || !user) {
      publish(null, null);
      setLoading(false);
      return;
    }

    async function load(attempt = 0) {
      // Déjà en cache : on recharge discrètement, sans afficher de spinner
      if (!(cache.userId === user.id && cache.profile)) setLoading(true);
      setError(null);

      try {
        const { data, error: fetchErr } = await withTimeout(getProfile(user.id), 8000, "getProfile");
        if (cancelled) return;

        if (fetchErr?.code === "PGRST116" || !data) {
          // First login on this device — create profile row from Clerk data
          const name  = [user.firstName, user.lastName].filter(Boolean).join(" ") || "Tradesperson";
          const email = user.primaryEmailAddress?.emailAddress ?? "";
          const trade = user.unsafeMetadata?.profession ?? "";

          const { data: created, error: createErr } = await withTimeout(
            createProfile(user.id, { name, email, trade }), 8000, "createProfile"
          );
          if (cancelled) return;

          if (createErr) {
            setError(createErr);
            setLoading(false);
            return;
          }
          publish(user.id, created);
        } else if (fetchErr) {
          setError(fetchErr);
        } else {
          publish(user.id, data);
        }

        setLoading(false);

      } catch (err) {
        console.error("[useProfile] load() failed:", err);

        const isTransient = (err instanceof TypeError && /fetch/i.test(err.message))
          || /timed out/i.test(err.message);

        if (isTransient && attempt < MAX_RETRIES && !cancelled) {
          const delay = 600 * (attempt + 1);
          setTimeout(() => { if (!cancelled) load(attempt + 1); }, delay);
          return;
        }

        if (!cancelled) {
          setError(err);
          setLoading(false);
        }
      }
    }

    load();

    return () => { cancelled = true; };
  }, [isLoaded, isSignedIn, user?.id]);

  // Rafraîchissement manuel — utilisé après une action qui modifie le
  // profil côté serveur (connexion Stripe, sauvegarde IBAN, etc.) pour
  // que l'UI reflète l'état à jour sans devoir remonter tout l'écran.
  // Volontairement simple (pas de retry/cancellation comme le chargement
  // initial) : un échec ici peut juste être retenté par l'utilisateur.
  const refresh = useCallback(async () => {
    if (!user) return;
    const { data, error: fetchErr } = await getProfile(user.id);
    if (!fetchErr && data) publish(user.id, data);
    return { data, error: fetchErr };
  }, [user]);

  return { profile, setProfile, loading, error, refresh };
}