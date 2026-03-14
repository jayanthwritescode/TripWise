
import { db, collection, query, where, getDocs, addDoc, Timestamp } from "../firebase";
import { generateItinerary as rawGenerateItinerary } from "./gemini";
import { TripDetails, Itinerary } from "../types";

const CACHE_COLLECTION = 'itineraryCache';

/**
 * FirebaseAILogic Service
 * Encapsulates AI generation with Firestore-based intelligent caching.
 */
export const FirebaseAILogic = {
  /**
   * Generates an itinerary with a cache-first strategy.
   */
  async generateItinerary(details: TripDetails): Promise<Itinerary> {
    const cacheKey = this.getCacheKey(details);
    
    // 1. Try to fetch from cache
    try {
      const q = query(collection(db, CACHE_COLLECTION), where("cacheKey", "==", cacheKey));
      const querySnapshot = await getDocs(q);
      
      if (!querySnapshot.empty) {
        const cachedData = querySnapshot.docs[0].data();
        console.log("[FirebaseAILogic] Cache Hit:", cacheKey);
        return cachedData.itinerary as Itinerary;
      }
    } catch (error) {
      console.warn("[FirebaseAILogic] Cache lookup failed:", error);
    }

    // 2. Generate new itinerary
    console.log("[FirebaseAILogic] Cache Miss. Generating with AI...");
    const itinerary = await rawGenerateItinerary(details);

    // 3. Save to cache asynchronously
    this.saveToCache(cacheKey, itinerary);

    return itinerary;
  },

  /**
   * Generates a unique cache key for a trip request.
   */
  getCacheKey(details: TripDetails): string {
    return `${details.destination.toLowerCase()}-${details.days}-${details.objective.toLowerCase()}`
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');
  },

  /**
   * Persists an itinerary to the global cache.
   */
  async saveToCache(cacheKey: string, itinerary: Itinerary): Promise<void> {
    try {
      await addDoc(collection(db, CACHE_COLLECTION), {
        cacheKey,
        itinerary,
        createdAt: Timestamp.now()
      });
      console.log("[FirebaseAILogic] Cached successfully:", cacheKey);
    } catch (error) {
      console.error("[FirebaseAILogic] Failed to cache:", error);
    }
  }
};
