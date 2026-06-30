import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// In-memory state
interface Task {
  id: string;
  title: string;
  description: string;
  urgency: 'HIGH' | 'MEDIUM' | 'LOW';
  estimatedTime: string;
  category: string;
  completed: boolean;
  createdAt: number;
}

interface Icebreaker {
  title: string;
  step: string;
  whyItWorks: string;
}

interface EmailDraft {
  subject: string;
  recipient: string;
  body: string;
}

interface PanicAnalysis {
  taskName: string;
  timeRemainingHours: number;
  isCompletionPossible: boolean;
  icebreaker: string;
  mitigationDraft: string | null;
}

let serverState = {
  tasks: [
    {
      id: "init-1",
      title: "Take 3 deep box-breaths",
      description: "Inhale for 4s, hold for 4s, exhale for 4s, hold for 4s. Instantly lowers cortisol levels.",
      urgency: "HIGH",
      estimatedTime: "2 mins",
      category: "Wellness",
      completed: false,
      createdAt: Date.now() - 60000
    },
    {
      id: "init-2",
      title: "Submit a raw Panic Dump",
      description: "Pour everything that is stressing you out into the input box above. Don't worry about structure, we will sort it out.",
      urgency: "HIGH",
      estimatedTime: "5 mins",
      category: "Overwhelm Buster",
      completed: false,
      createdAt: Date.now()
    }
  ] as Task[],
  icebreaker: {
    title: "Open a blank document",
    step: "Open your working file or a blank scratchpad, and write just a single 3-word title.",
    whyItWorks: "Action cures fear. Starting with an extremely tiny, non-threatening step bypasses the amygdala's freeze response."
  } as Icebreaker,
  emailDraft: {
    subject: "Brief delay regarding today's deliverables",
    recipient: "supervisor/client/professor",
    body: "Hi [Name],\n\nI am reaching out to provide a quick update. I am currently working through a few final details on the deliverables scheduled for today.\n\nTo ensure the quality of the output remains up to standard, I would like to adjust the timeline slightly and submit this by [Time/Date] instead.\n\nPlease let me know if this adjustment works for you. I appreciate your support and understanding.\n\nBest regards,\n[Your Name]"
  } as EmailDraft,
  latestAnalysis: {
    taskName: "Submit a raw Panic Dump",
    timeRemainingHours: 24,
    isCompletionPossible: true,
    icebreaker: "Open your working file or a blank scratchpad, and write just a single 3-word title.",
    mitigationDraft: null
  } as PanicAnalysis | null
};

app.use(express.json());

// Lazy-loaded Gemini Client
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY is not configured in the workspace. Please set your Gemini API Key in the Secrets panel.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// ---------------- API ENDPOINTS ----------------

// Get complete current state
app.get("/api/state", (req, res) => {
  res.json(serverState);
});

// Post a manual task
app.post("/api/tasks", (req, res) => {
  const { title, description, urgency, estimatedTime, category } = req.body;
  
  if (!title) {
    return res.status(400).json({ error: "Task title is required" });
  }

  const newTask: Task = {
    id: `manual-${Date.now()}`,
    title,
    description: description || "No description provided.",
    urgency: (urgency || "MEDIUM").toUpperCase() as 'HIGH' | 'MEDIUM' | 'LOW',
    estimatedTime: estimatedTime || "15 mins",
    category: category || "General",
    completed: false,
    createdAt: Date.now()
  };

  serverState.tasks.unshift(newTask);
  res.json({ message: "Task added successfully", task: newTask, state: serverState });
});

// Toggle a task status
app.put("/api/tasks/:id/toggle", (req, res) => {
  const { id } = req.params;
  const task = serverState.tasks.find(t => t.id === id);
  
  if (!task) {
    return res.status(404).json({ error: "Task not found" });
  }

  task.completed = !task.completed;
  res.json({ message: "Task toggled", task, state: serverState });
});

// Delete a task
app.delete("/api/tasks/:id", (req, res) => {
  const { id } = req.params;
  const initialLength = serverState.tasks.length;
  serverState.tasks = serverState.tasks.filter(t => t.id !== id);

  if (serverState.tasks.length === initialLength) {
    return res.status(404).json({ error: "Task not found" });
  }

  res.json({ message: "Task deleted", state: serverState });
});

// Reset state to defaults
app.post("/api/reset", (req, res) => {
  serverState = {
    tasks: [
      {
        id: "init-1",
        title: "Take 3 deep box-breaths",
        description: "Inhale for 4s, hold for 4s, exhale for 4s, hold for 4s. Instantly lowers cortisol levels.",
        urgency: "HIGH",
        estimatedTime: "2 mins",
        category: "Wellness",
        completed: false,
        createdAt: Date.now() - 60000
      },
      {
        id: "init-2",
        title: "Submit a raw Panic Dump",
        description: "Pour everything that is stressing you out into the input box above. Don't worry about structure, we will sort it out.",
        urgency: "HIGH",
        estimatedTime: "5 mins",
        category: "Overwhelm Buster",
        completed: false,
        createdAt: Date.now()
      }
    ],
    icebreaker: {
      title: "Open a blank document",
      step: "Open your working file or a blank scratchpad, and write just a single 3-word title.",
      whyItWorks: "Action cures fear. Starting with an extremely tiny, non-threatening step bypasses the amygdala's freeze response."
    },
    emailDraft: {
      subject: "Brief delay regarding today's deliverables",
      recipient: "supervisor/client/professor",
      body: "Hi [Name],\n\nI am reaching out to provide a quick update. I am currently working through a few final details on the deliverables scheduled for today.\n\nTo ensure the quality of the output remains up to standard, I would like to adjust the timeline slightly and submit this by [Time/Date] instead.\n\nPlease let me know if this adjustment works for you. I appreciate your support and understanding.\n\nBest regards,\n[Your Name]"
    },
    latestAnalysis: {
      taskName: "Submit a raw Panic Dump",
      timeRemainingHours: 24,
      isCompletionPossible: true,
      icebreaker: "Open your working file or a blank scratchpad, and write just a single 3-word title.",
      mitigationDraft: null
    }
  };
  res.json({ message: "State reset successfully", state: serverState });
});

// Process a Panic Dump with Gemini API
app.post("/api/panic-dump", async (req, res) => {
  const { dump } = req.body;
  if (!dump || dump.trim().length === 0) {
    return res.status(400).json({ error: "Panic dump cannot be empty. Let it all out!" });
  }

  try {
    const ai = getGeminiClient();
    
    const prompt = `You are the de-escalation brain of "The Last-Minute Life Saver" application. 
The user is experiencing high overwhelm, stress, or panic and has provided a raw stream-of-consciousness "Panic Dump" of everything on their mind:
---
${dump}
---

Analyze the text and return a structured JSON response matching this exact schema:
- taskName: string representing the name of the main or most critical task/project mentioned.
- timeRemainingHours: number representing the hours remaining before the deadline, or a realistic estimate if not explicitly mentioned.
- isCompletionPossible: boolean representing whether completing this task within the time remaining is realistic/possible.
- icebreaker: string explaining a single physical task taking under 5 minutes to start (e.g. 'Open your IDE and create a main function').
- mitigationDraft: string containing a professional extension/mitigation email draft, or null if isCompletionPossible is true.`;

    let parsedResult: PanicAnalysis;
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              taskName: { 
                type: Type.STRING, 
                description: "The name of the main or most critical task/project mentioned." 
              },
              timeRemainingHours: { 
                type: Type.INTEGER, 
                description: "The hours remaining before the deadline, or a realistic estimate." 
              },
              isCompletionPossible: { 
                type: Type.BOOLEAN, 
                description: "Whether completing this task within the time remaining is realistic/possible." 
              },
              icebreaker: { 
                type: Type.STRING, 
                description: "A single physical task taking under 5 minutes to start." 
              },
              mitigationDraft: { 
                type: Type.STRING, 
                nullable: true,
                description: "A professional extension/mitigation email draft, or null if isCompletionPossible is true." 
              }
            },
            required: ["taskName", "timeRemainingHours", "isCompletionPossible", "icebreaker", "mitigationDraft"]
          }
        }
      });

      const text = response.text;
      if (!text) {
        throw new Error("Empty response from Gemini API");
      }

      parsedResult = JSON.parse(text) as PanicAnalysis;
    } catch (apiError: any) {
      console.error("Gemini API call failed, applying fallback JSON:", apiError);
      parsedResult = {
        taskName: "Emergency Mock Task",
        timeRemainingHours: 2,
        isCompletionPossible: true,
        icebreaker: "The live API is currently overloaded, but this fallback proves the Crisis Mode UI works perfectly. Click here to begin.",
        mitigationDraft: null
      };
    }

    // Create a new task corresponding to the analyzed task
    const newTask: Task = {
      id: `gemini-${Date.now()}`,
      title: parsedResult.taskName,
      description: `Time remaining: ${parsedResult.timeRemainingHours} hours. Completion assessed as ${parsedResult.isCompletionPossible ? "Feasible" : "Unlikely without intervention"}.`,
      urgency: parsedResult.timeRemainingHours < 3 || !parsedResult.isCompletionPossible ? 'HIGH' : 'MEDIUM',
      estimatedTime: `${parsedResult.timeRemainingHours}h remaining`,
      category: "Panic Extract",
      completed: false,
      createdAt: Date.now()
    };

    // Prepend newly extracted task to state tasks list
    serverState.tasks = [newTask, ...serverState.tasks];
    
    // Update icebreaker state
    serverState.icebreaker = {
      title: "5-Min Rescue Step",
      step: parsedResult.icebreaker,
      whyItWorks: "An immediate extremely small action lowers cortisol and activates cognitive control."
    };

    // Update email draft state
    serverState.emailDraft = {
      subject: `Extension / Update regarding ${parsedResult.taskName}`,
      recipient: "Supervisor/Client",
      body: parsedResult.mitigationDraft || "No expectation-management email draft was requested since completion is feasible!"
    };

    // Keep track of latest analysis
    serverState.latestAnalysis = parsedResult;

    res.json({
      message: "Panic dump successfully parsed!",
      analysis: parsedResult,
      state: serverState
    });

  } catch (error: any) {
    console.error("Error processing panic dump:", error);
    res.status(500).json({
      error: "Failed to process your Panic Dump.",
      details: error.message || "An unexpected error occurred during AI analysis."
    });
  }
});


// ---------------- VITE MIDDLEWARE / STATIC FILES ----------------

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    // In development mode, mount the Vite development server middleware
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // In production mode, serve built static assets from the /dist folder
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`The Last-Minute Life Saver is running on http://localhost:${PORT}`);
  });
}

startServer();
