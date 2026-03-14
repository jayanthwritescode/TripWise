import { getAI, getGenerativeModel, getImagenModel, SchemaType, GoogleAIBackend } from 'firebase/ai';
import { initializeApp, getApps } from 'firebase/app';
import { TripDetails, Itinerary, SearchResult, FlightInfo, HeroImage, GroundingChunk } from "../types";

const getAiInstance = () => {
  const customKey = localStorage.getItem('tripwise_gemini_key');
  if (!customKey || customKey.trim() === '') {
    throw new Error("Missing Gemini API Key. Please configure your API key in the settings.");
  }
  
  const existingApps = getApps();
  const customApp = existingApps.find(a => a.name.startsWith('TripwiseAI_') && a.options.apiKey === customKey);
  
  if (customApp) {
    return getAI(customApp, { backend: new GoogleAIBackend() });
  } else {
    const uniqueName = 'TripwiseAI_' + Date.now();
    const newApp = initializeApp({ 
      apiKey: customKey,
      projectId: 'tripwise-hosting' 
    }, uniqueName);
    return getAI(newApp, { backend: new GoogleAIBackend() });
  }
};

/**
 * Robust JSON extractor to handle Markdown blocks and conversational filler
 */
const extractJson = (text: string): string => {
  const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (match) return match[1].trim();
  // Fallback: carefully search for the first [ or { and last ] or }
  const firstBrace = text.indexOf('{');
  const firstBracket = text.indexOf('[');
  const startIdx = (firstBrace !== -1 && firstBracket !== -1) 
    ? Math.min(firstBrace, firstBracket) 
    : Math.max(firstBrace, firstBracket);
  
  const lastBrace = text.lastIndexOf('}');
  const lastBracket = text.lastIndexOf(']');
  const endIdx = Math.max(lastBrace, lastBracket);

  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    return text.substring(startIdx, endIdx + 1);
  }
  return text.trim();
};
/**
 * Autocomplete: Uses gemini-flash-lite-latest for extremely fast location suggestions.
 */
export const getDestinationSuggestions = async (input: string): Promise<string[]> => {
  if (!input || input.trim().length < 2) return [];
  
  const prompt = `List 5 travel destinations (City, Country) starting with or relevant to: "${input}". Output ONLY a JSON array of strings. Be concise.`;

  try {
    const model = getGenerativeModel(getAiInstance(), {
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
    
    const cleanJson = extractJson(text);
    const parsed = JSON.parse(cleanJson);
    
    // Attempt to handle if AI incorrectly nests or provides objects instead
    if (Array.isArray(parsed)) {
       return parsed.map(item => typeof item === 'string' ? item : (item.name || item.city || Object.values(item)[0] || ''));
    }
    return [];
  } catch (error: any) {
    // Suppress console error if user simply aborted/hit quota to prevent UI crashes
    console.warn("Location autocomplete fallback:", error?.message || error);
    return [];
  }
};

/**
 * Illustration Generation: Uses gemini-2.5-flash-image.
 */
export const generateDestinationIllustration = async (destination: string, heroSearchTerm?: string): Promise<HeroImage | undefined> => {
  const prompt = `Professional travel photography of ${destination}. Context: ${heroSearchTerm || 'scenic vista'}. Ultra-high resolution, cinematic lighting, luxury magazine style. No text.`;

  try {
    // Use getImagenModel specifically designed for Imagen 3 models
    const model = getImagenModel(getAiInstance(), { model: 'imagen-3.0-generate-002' });
    const response = await model.generateImages(prompt);

    if (response.images && response.images.length > 0) {
      const base64Data = response.images[0].bytesBase64Encoded;
      const mimeType = response.images[0].mimeType || 'image/png';
      const imageUrl = `data:${mimeType};base64,${base64Data}`;
      
      return {
        url: imageUrl,
        photographerName: "TripWise AI Artist",
        photographerUrl: "#"
      };
    }
    
    return undefined;
  } catch (error: any) {
    console.warn("Destination image generation fallback:", error?.message || error);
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
    const model = getGenerativeModel(getAiInstance(), {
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
    
    const cleanJson = extractJson(json);
    return JSON.parse(cleanJson) as Itinerary;
  } catch (e: any) {
    console.error("Failed to parse itinerary JSON. Raw error:", e);
    throw new Error(e.message || "The itinerary was generated but is in an invalid format. Please try again.");
  }
};

export const searchTravelData = async (query: string, isFlight: boolean = false): Promise<SearchResult> => {  
  const prompt = isFlight 
    ? `Find 3 flight options for: ${query}. 
       Be strict and format exactly like this for each option (do not write any introduction or conclusion):
       NAME: [Airline]
       DURATION: [h/m]
       STOPS: [Number]
       TIMES: [Dep-Arr]
       LAYOVERS: [Cities/None]
       AMENITIES: [Features]
       PRICE: [Cost]
       TAG: [Label like 'Cheapest', 'Fastest']
       REASONING: [Why you picked this]
       ---`
    : `Find 3 hotels for: ${query}.
       Be strict and format exactly like this for each option (do not write any introduction or conclusion):
       NAME: [Name]
       RATING: [X/5]
       PRICE: [Rate per night]
       TAG: [Label like 'Most Popular', 'Best Value']
       REASONING: [Why you picked this]
       CONTEXT: [Location details]
       ---`;

  try {
    const model = getGenerativeModel(getAiInstance(), {
      // Use 1.5-pro for reliable search grounding
      model: "gemini-1.5-pro",
      generationConfig: {
        maxOutputTokens: 2000,
      },
      tools: [{ googleSearch: {} }] as any // Bypass strict TS errors for tool structure
    });

    const response = await model.generateContent(prompt);
    
    // Extract search grounding metadata
    const candidates = response.response.candidates;
    const sources: GroundingChunk[] = [];
    if (candidates && candidates.length > 0 && candidates[0].groundingMetadata?.groundingChunks) {
      for (const chunk of candidates[0].groundingMetadata.groundingChunks) {
        if (chunk.web && chunk.web.uri) {
          sources.push({
            web: {
              uri: chunk.web.uri,
              title: chunk.web.title || chunk.web.uri
            }
          });
        }
      }
    }

    return {
      text: response.response.text() || "No options found.",
      sources
    };
  } catch (e) {
      console.error(e);
      return {
          text: "No options found.",
          sources: []
      }
  }
};
