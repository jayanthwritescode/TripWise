import { getAI, getGenerativeModel, SchemaType, GoogleAIBackend } from 'firebase/ai';
import { app } from '../firebase';
import { TripDetails, Itinerary, SearchResult, FlightInfo, HeroImage } from "../types";

const ai = getAI(app, { backend: new GoogleAIBackend() });

/**
 * Autocomplete: Uses gemini-flash-lite-latest for extremely fast location suggestions.
 */
export const getDestinationSuggestions = async (input: string): Promise<string[]> => {
  if (!input || input.trim().length < 2) return [];
  
  const prompt = `List 5 travel destinations (City, Country) starting with or relevant to: "${input}". Output ONLY a JSON array of strings. Be concise.`;

  try {
    const model = getGenerativeModel(ai, {
      model: "gemini-flash-lite-latest",
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: SchemaType.ARRAY,
          items: { type: SchemaType.STRING }
        },
        maxOutputTokens: 250
      }
    });

    const response = await model.generateContent(prompt);
    const text = response.response.text()?.trim();
    if (!text) return [];
    
    // Robust parsing: strip potential markdown code blocks and whitespace
    const cleanJson = text.replace(/^```json\n?/, '').replace(/\n?```$/, '').trim();
    return JSON.parse(cleanJson);
  } catch (error) {
    console.error("Failed to fetch suggestions:", error);
    return [];
  }
};

/**
 * Illustration Generation: Uses gemini-2.5-flash-image.
 */
export const generateDestinationIllustration = async (destination: string, heroSearchTerm?: string): Promise<HeroImage | undefined> => {
  const prompt = `Professional travel photography of ${destination}. Context: ${heroSearchTerm || 'scenic vista'}. Ultra-high resolution, cinematic lighting, luxury magazine style. No text.`;

  try {
    // Note: firebase/ai may not natively expose imageConfig types for 2.5-flash-image in generateContent,
    // so we provide standard config and extract inlineData just like before.
    const model = getGenerativeModel(ai, { model: 'gemini-2.5-flash-image' });
    const response = await model.generateContent(prompt);

    const candidates = response.response.candidates;
    if (candidates && candidates.length > 0) {
      const parts = candidates[0].content.parts;
      for (const part of parts) {
        if (part.inlineData) {
          const base64Data = part.inlineData.data;
          const imageUrl = `data:image/png;base64,${base64Data}`;
          
          return {
            url: imageUrl,
            photographerName: "TripWise AI Artist",
            photographerUrl: "#"
          };
        }
      }
    }
    
    return undefined;
  } catch (error) {
    console.error("Failed to generate AI image:", error);
    return {
      url: "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=80",
      photographerName: "Curated Collection",
      photographerUrl: "#"
    };
  }
};

/**
 * Itinerary Generation: Uses gemini-3-flash-preview for the best balance of speed and reasoning.
 */
export const generateItinerary = async (details: TripDetails): Promise<Itinerary> => {  
  const prompt = `Create a travel itinerary for ${details.days} days in ${details.destination} starting ${details.startDate}. Objective: ${details.objective}. 
  Provide title, summary, 3-4 comma-separated heroSearchTerm tags, and daily Morning/Afternoon/Evening activities with realistic weather.`;

  try {
    const model = getGenerativeModel(ai, {
      model: "gemini-3-flash-preview",
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            title: { type: SchemaType.STRING },
            summary: { type: SchemaType.STRING },
            heroSearchTerm: { type: SchemaType.STRING },
            days: {
              type: SchemaType.ARRAY,
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  day: { type: SchemaType.NUMBER },
                  theme: { type: SchemaType.STRING },
                  weather: {
                    type: SchemaType.OBJECT,
                    properties: {
                      condition: { type: SchemaType.STRING },
                      tempHigh: { type: SchemaType.NUMBER },
                      tempLow: { type: SchemaType.NUMBER }
                    },
                    required: ["condition", "tempHigh", "tempLow"]
                  },
                  activities: {
                    type: SchemaType.ARRAY,
                    items: {
                      type: SchemaType.OBJECT,
                      properties: {
                        time: { type: SchemaType.STRING },
                        duration: { type: SchemaType.STRING },
                        title: { type: SchemaType.STRING },
                        description: { type: SchemaType.STRING },
                        location: { type: SchemaType.STRING }
                      },
                      required: ["time", "duration", "title", "description"]
                    }
                  }
                },
                required: ["day", "theme", "activities"]
              }
            }
          },
          required: ["title", "summary", "heroSearchTerm", "days"]
        }
      }
    });

    const response = await model.generateContent(prompt);
    const json = response.response.text()?.trim();
    
    if (!json) throw new Error("Our planners are temporarily unavailable. Please try again.");
    
    const cleanJson = json.replace(/^```json\n?/, '').replace(/\n?```$/, '').trim();
    return JSON.parse(cleanJson);
  } catch (e) {
    console.error("Failed to parse itinerary JSON:", e);
    throw new Error("The itinerary was generated but is in an invalid format. Please try again.");
  }
};

export const searchTravelData = async (query: string, isFlight: boolean = false): Promise<SearchResult> => {  
  const prompt = isFlight 
    ? `Find 3 flight options for: ${query}. 
       Format exactly:
       NAME: [Airline]
       DURATION: [h/m]
       STOPS: [Number]
       TIMES: [Dep-Arr]
       LAYOVERS: [Cities/None]
       AMENITIES: [Features]
       PRICE: [Cost]
       TAG: [Label]
       REASONING: [Why]
       ---`
    : `Find 3 hotels for: ${query}.
       Format:
       NAME: [Name]
       RATING: [X/5]
       PRICE: [Rate]
       TAG: [Label]
       REASONING: [Why]
       CONTEXT: [Location]
       ---`;

  try {
    const model = getGenerativeModel(ai, {
      model: "gemini-3-flash-preview",
      generationConfig: {
        maxOutputTokens: 2000,
      },
      tools: [{ googleSearch: {} }] // If the SDK type definition misses googleSearch, this might throw a ts error, but should run fine
    });

    const response = await model.generateContent(prompt);

    return {
      text: response.response.text() || "No options found.",
      sources: [] // Ignoring grounding chunks as they are complex to extract generically
    };
  } catch (e) {
      console.error(e);
      return {
          text: "No options found.",
          sources: []
      }
  }
};
