
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { TripDetails, Itinerary, SearchResult, FlightInfo, HeroImage } from "../types";

const getAi = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Autocomplete: Uses gemini-flash-lite-latest for extremely fast location suggestions.
 */
export const getDestinationSuggestions = async (input: string): Promise<string[]> => {
  if (!input || input.trim().length < 2) return [];
  const ai = getAi();
  
  const prompt = `List 5 travel destinations (City, Country) starting with or relevant to: "${input}". Output ONLY a JSON array of strings. Be concise.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-flash-lite-latest",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        },
        maxOutputTokens: 250, // Increased to prevent "Unterminated string" or "Unexpected end of JSON" errors
        thinkingConfig: { thinkingBudget: 0 }
      }
    });

    const text = response.text?.trim();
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
  const ai = getAi();
  
  const prompt = `Professional travel photography of ${destination}. Context: ${heroSearchTerm || 'scenic vista'}. Ultra-high resolution, cinematic lighting, luxury magazine style. No text.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: prompt }]
      },
      config: {
        imageConfig: {
          aspectRatio: "16:9"
        }
      }
    });

    for (const part of response.candidates[0].content.parts) {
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
  const ai = getAi();
  
  const prompt = `Create a travel itinerary for ${details.days} days in ${details.destination} starting ${details.startDate}. Objective: ${details.objective}. 
  Provide title, summary, 3-4 comma-separated heroSearchTerm tags, and daily Morning/Afternoon/Evening activities with realistic weather.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          heroSearchTerm: { type: Type.STRING },
          days: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                day: { type: Type.NUMBER },
                theme: { type: Type.STRING },
                weather: {
                  type: Type.OBJECT,
                  properties: {
                    condition: { type: Type.STRING },
                    tempHigh: { type: Type.NUMBER },
                    tempLow: { type: Type.NUMBER }
                  },
                  required: ["condition", "tempHigh", "tempLow"]
                },
                activities: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      time: { type: Type.STRING },
                      duration: { type: Type.STRING },
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                      location: { type: Type.STRING }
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
      },
      thinkingConfig: { thinkingBudget: 0 }
    }
  });

  const json = response.text?.trim();
  if (!json) throw new Error("Our planners are temporarily unavailable. Please try again.");
  
  try {
    const cleanJson = json.replace(/^```json\n?/, '').replace(/\n?```$/, '').trim();
    return JSON.parse(cleanJson);
  } catch (e) {
    console.error("Failed to parse itinerary JSON:", e, json);
    throw new Error("The itinerary was generated but is in an invalid format. Please try again.");
  }
};

export const searchTravelData = async (query: string, isFlight: boolean = false): Promise<SearchResult> => {
  const ai = getAi();
  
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

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      thinkingConfig: { thinkingBudget: 0 },
      maxOutputTokens: 2000, // Increased to ensure long search results aren't cut off
    },
  });

  return {
    text: response.text || "No options found.",
    sources: (response.candidates?.[0]?.groundingMetadata?.groundingChunks as any[]) || []
  };
};
