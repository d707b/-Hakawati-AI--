
import { GoogleGenAI, Type } from "@google/genai";
import { Character, StoryScene } from "../types";

// Safety check to prevent "Black Screen" crash if process is undefined in browser
const apiKey = (typeof process !== "undefined" && process.env) ? process.env.API_KEY : "";
const ai = new GoogleGenAI({ apiKey: apiKey });

// استخدام الموديل الاحترافي للمهام النصية المعقدة لضمان جودة السيناريو
const TEXT_MODEL = "gemini-3-pro-preview";
// استخدام موديل الصور الأحدث والأسرع
const IMAGE_MODEL = "gemini-2.5-flash-image";

/**
 * دالة مساعدة لتنظيف نصوص JSON في حال قام الموديل بإضافة علامات Markdown
 */
const cleanJsonString = (jsonStr: string): string => {
  return jsonStr.replace(/```json/g, "").replace(/```/g, "").trim();
};

export const expandIdeaToStory = async (
  idea: string,
  genre: string,
  style: string,
  length: string
): Promise<{ title: string; story: string }> => {
  const prompt = `
    Role: Professional Anime Scriptwriter.
    Task: Expand this idea into a structured narrative in ARABIC and generate a Catchy Title.
    
    Idea: "${idea}"
    Genre: ${genre}
    Art Style: ${style}
    
    OUTPUT FORMAT:
    Return a JSON object:
    {
      "title": "A short, creative Arabic title for the story",
      "story": "The full detailed story text in Arabic..."
    }
  `;

  try {
    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            story: { type: Type.STRING }
          },
          required: ["title", "story"]
        }
      }
    });

    const cleanedText = cleanJsonString(response.text || "{}");
    return JSON.parse(cleanedText);
  } catch (error) {
    console.error("Error in expandIdeaToStory:", error);
    // Fallback if JSON parsing fails
    return { title: "قصة جديدة", story: "" };
  }
};

export const breakdownStoryIntoScenes = async (storyText: string): Promise<StoryScene[]> => {
  const prompt = `
    Break this story into sequential visual frames for an anime storyboard.
    
    Story: "${storyText.substring(0, 15000)}"

    RULES:
    - Each scene represents a critical visual beat.
    - Describe the action, camera angle (Cinematic), and lighting.
    - Maintain visual consistency in character clothes and surroundings.
    - Provide the output ONLY as a valid JSON array of objects.

    Output JSON Format:
    [
      { "text": "Visual description of the frame in detail..." }
    ]
  `;

  try {
    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: { text: { type: Type.STRING } },
            required: ["text"]
          }
        }
      }
    });

    const cleanedText = cleanJsonString(response.text || "[]");
    const parsed = JSON.parse(cleanedText);
    
    return parsed.map((item: any) => ({
      id: crypto.randomUUID(),
      text: item.text,
      isLoadingImage: false
    }));
  } catch (error) {
    console.error("Error in breakdownStoryIntoScenes:", error);
    return [];
  }
};

export const analyzeStoryAndExtractCharacters = async (storyText: string, style: string): Promise<Character[]> => {
  const prompt = `
    Extract main characters from this story and define their anime visual sheets.
    Story: "${storyText.substring(0, 15000)}"
    Style: ${style}

    CHARACTER SHEET RULES:
    - Describe distinct facial features, hair style/color, and specific outfits.
    - Style must be consistent with ${style}.
    - Focus on high-detail character design.

    Output JSON Format:
    [
      {
        "name": "Name in Arabic",
        "roleDescription": "Role and personality in Arabic",
        "visualPrompt": "Detailed English prompt describing the character's physical appearance, clothing, and accessories."
      }
    ]
  `;

  try {
    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              roleDescription: { type: Type.STRING },
              visualPrompt: { type: Type.STRING }
            },
            required: ["name", "roleDescription", "visualPrompt"]
          }
        }
      }
    });

    const cleanedText = cleanJsonString(response.text || "[]");
    const parsed = JSON.parse(cleanedText);
    
    return parsed.map((c: any) => ({
      id: crypto.randomUUID(),
      name: c.name,
      description: c.roleDescription,
      visualPrompt: c.visualPrompt
    }));
  } catch (error) {
    console.error("Error in analyzeStoryAndExtractCharacters:", error);
    return [];
  }
};

export const generateImage = async (prompt: string, aspectRatio: string = "1:1", isCharacterSheet: boolean = false): Promise<string | undefined> => {
  let enhancedPrompt = "";
  
  if (isCharacterSheet) {
    // Specific style for Character Cards based on the "Imran" reference
    enhancedPrompt = `
      (Concept Art Character Sheet:1.5), (RPG Character Selection Screen Style),
      Subject: ${prompt},
      Visual Style: Dark Fantasy Anime, Detailed Lineart, Cel Shaded with Texture.
      Background: Dark abstract background, subtle smoke, atmospheric dark vignette.
      Lighting: Cinematic Rim Lighting (Blue/Cyan Ether Glow), Dramatic shadows on face.
      Details: Visible concept art labels with lines pointing to gear/features (aesthetic only), high contrast, masterpiece, 8k resolution, full body or knees up shot.
    `;
  } else {
    // Scene Style
    enhancedPrompt = `
      (High-Budget Cinematic Anime Art Style, Masterpiece, 8k, Detailed Textures, 
      Atmospheric Lighting, Dynamic Composition, Ufotable/Mappa aesthetic): 
      ${prompt}
    `;
  }

  try {
    const response = await ai.models.generateContent({
      model: IMAGE_MODEL,
      contents: { parts: [{ text: enhancedPrompt }] },
      config: { imageConfig: { aspectRatio: aspectRatio as any } }
    });

    if (response.candidates?.[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData?.data) {
          return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
      }
    }
    return undefined;
  } catch (error) {
    console.error("Image generation failed", error);
    return undefined;
  }
};

export const constructScenePrompt = (
  sceneText: string,
  characters: Character[],
  style: string
): string => {
  const charContext = characters.map(c => `[Character: ${c.name}, Appearance: ${c.visualPrompt}]`).join(" ");
  return `
    Scene Description: ${sceneText}
    Active Characters to render: ${charContext}
    Environment: Maintain visual continuity with previous scenes.
    Art Style: ${style}, high contrast, cinematic anime, 8k resolution.
  `;
};
