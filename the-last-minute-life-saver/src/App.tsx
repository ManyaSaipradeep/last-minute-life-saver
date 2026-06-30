import { useState, useEffect, FormEvent } from "react";
import { 
  AlertOctagon, 
  Sparkles, 
  Plus, 
  CheckCircle, 
  Circle, 
  Trash2, 
  Clipboard, 
  Check, 
  RefreshCw, 
  AlertCircle, 
  Zap, 
  HelpCircle,
  FileText,
  Mail,
  Flame,
  Gauge
} from "lucide-react";
import { Task, Icebreaker, EmailDraft, ServerState } from "./types";

export default function App() {
  const [currentView, setCurrentView] = useState<'standard' | 'crisis'>('standard');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [icebreaker, setIcebreaker] = useState<Icebreaker>({
    title: "Open a blank document",
    step: "Open your working file or a blank scratchpad, and write just a single 3-word title.",
    whyItWorks: "Action cures fear. Starting with an extremely tiny, non-threatening step bypasses the amygdala's freeze response."
  });
  const [emailDraft, setEmailDraft] = useState<EmailDraft>({
    subject: "Brief delay regarding today's deliverables",
    recipient: "supervisor/client/professor",
    body: "Hi [Name],\n\nI am reaching out to provide a quick update. I am currently working through a few final details on the deliverables scheduled for today.\n\nTo ensure the quality of the output remains up to standard, I would like to adjust the timeline slightly and submit this by [Time/Date] instead.\n\nPlease let me know if this adjustment works for you. I appreciate your support and understanding.\n\nBest regards,\n[Your Name]"
  });
  const [isCompletionPossible, setIsCompletionPossible] = useState<boolean>(true);

  const [panicInput, setPanicInput] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  // Manual task state
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newUrgency, setNewUrgency] = useState<'HIGH' | 'MEDIUM' | 'LOW'>('MEDIUM');
  const [newEstTime, setNewEstTime] = useState("15 mins");
  const [newCategory, setNewCategory] = useState("General");
  const [showAddTask, setShowAddTask] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);

  // Load initial state
  useEffect(() => {
    fetchState();
  }, []);

  const fetchState = async () => {
    try {
      const res = await fetch("/api/state");
      if (!res.ok) throw new Error("Failed to load server state");
      const data: ServerState = await res.json();
      setTasks(data.tasks);
      if (data.icebreaker) setIcebreaker(data.icebreaker);
      if (data.emailDraft) setEmailDraft(data.emailDraft);
      if (data.latestAnalysis) {
        setIsCompletionPossible(data.latestAnalysis.isCompletionPossible);
      } else {
        setIsCompletionPossible(true);
      }
    } catch (err: any) {
      console.error(err);
      setApiError("Could not reach the server. Make sure the server.ts is running.");
    }
  };

  const triggerNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  // Submit Panic Dump to Gemini
  const handlePanicSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!panicInput.trim()) return;

    setIsAnalyzing(true);
    setApiError(null);

    try {
      const res = await fetch("/api/panic-dump", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dump: panicInput }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to process panic dump");
      }

      setTasks(data.state.tasks);
      setIcebreaker(data.state.icebreaker);
      setEmailDraft(data.state.emailDraft);
      
      const analysis = data.analysis;
      if (analysis) {
        setIsCompletionPossible(analysis.isCompletionPossible);
        
        // 1. If the API returns timeRemainingHours less than 3, OR if isCompletionPossible is false, 
        // automatically set the currentView to 'crisis'.
        if (analysis.timeRemainingHours < 3 || analysis.isCompletionPossible === false) {
          setCurrentView('crisis');
          triggerNotification(`⚠️ Emergency mode activated: ${analysis.taskName}`);
        } else {
          setCurrentView('standard');
          triggerNotification(`🎯 Added task "${analysis.taskName}" to your dashboard.`);
        }
      } else {
        setIsCompletionPossible(true);
        triggerNotification("Gemini successfully decompressed your panic! Loaded raw tasks & solutions.");
      }
      
      setPanicInput("");
    } catch (err: any) {
      console.error(err);
      setApiError(err.message || "An unexpected error occurred while communicating with Gemini API.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Add Manual Task
  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle,
          description: newDesc,
          urgency: newUrgency,
          estimatedTime: newEstTime,
          category: newCategory
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add task");

      setTasks(data.state.tasks);
      setNewTitle("");
      setNewDesc("");
      setNewUrgency("MEDIUM");
      setNewEstTime("15 mins");
      setNewCategory("General");
      setShowAddTask(false);
      triggerNotification("New task created successfully.");
    } catch (err: any) {
      console.error(err);
      setApiError(err.message || "Could not add task.");
    }
  };

  // Toggle Task Completed
  const handleToggleTask = async (id: string) => {
    try {
      const res = await fetch(`/api/tasks/${id}/toggle`, { method: "PUT" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to toggle task");
      setTasks(data.state.tasks);
    } catch (err: any) {
      console.error(err);
      setApiError(err.message || "Could not toggle task.");
    }
  };

  // Delete Task
  const handleDeleteTask = async (id: string) => {
    try {
      const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete task");
      setTasks(data.state.tasks);
      triggerNotification("Task removed.");
    } catch (err: any) {
      console.error(err);
      setApiError(err.message || "Could not delete task.");
    }
  };

  // Reset State to Initial
  const handleReset = async () => {
    if (!confirm("Are you sure you want to reset everything back to the onboarding tutorial state?")) return;
    try {
      const res = await fetch("/api/reset", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error("Failed to reset state");
      setTasks(data.state.tasks);
      setIcebreaker(data.state.icebreaker);
      setEmailDraft(data.state.emailDraft);
      setIsCompletionPossible(true);
      triggerNotification("System state reset to onboarding default.");
    } catch (err: any) {
      console.error(err);
      setApiError("Failed to reset state.");
    }
  };

  // Copy Email to Clipboard
  const handleCopyToClipboard = () => {
    const textToCopy = `Subject: ${emailDraft.subject}\n\n${emailDraft.body}`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    triggerNotification("Copied draft email to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  // Preset panic dumps for easy demo/testing
  const fillPreset = (text: string) => {
    setPanicInput(text);
  };

  const presets = [
    {
      label: "Late Freelance Project",
      text: "Oh god my client project is due in 3 hours but my computer crashed earlier and I have to redo the entire navigation header plus test 10 endpoints. I feel so overwhelmed and I want to just crawl into bed. How am I going to tell them it's late? I need to ask for a 24hr extension but my brain is frozen."
    },
    {
      label: "Crushing Exam Stress",
      text: "I have a massive biology exam tomorrow morning and also an English essay due at midnight. I haven't even finished reading Chapter 12 and the essay requires 3 credible sources that I haven't found yet. I'm shaking and can't focus on either of them."
    },
    {
      label: "Work Presentation Panic",
      text: "My quarterly slide deck is due tomorrow at 9 AM to my VP. I have the rough charts in a spreadsheet but the design is super messy, and I also need to write a summary of why the user engagement dropped. I feel totally stuck and paralyzed by perfectionism."
    }
  ];

  const highUrgencyCount = tasks.filter(t => t.urgency === 'HIGH' && !t.completed).length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-rose-500 selection:text-white" id="main-container">
      
      {/* 4. Temporary / Manual Toggle and Quick Action bar at the very top */}
      <div className="bg-slate-900 border-b border-slate-800 py-3 px-4 sm:px-6 sticky top-0 z-50 flex flex-wrap items-center justify-between gap-3 shadow-md" id="control-bar">
        <div className="flex items-center gap-3" id="brand-indicator">
          <Flame className="w-6 h-6 text-rose-500 animate-pulse" />
          <span className="font-bold text-slate-100 tracking-tight text-sm sm:text-base">
            The Last-Minute Life Saver
          </span>
          <span className="bg-rose-950/80 text-rose-400 border border-rose-800 text-[10px] uppercase font-semibold tracking-widest px-2 py-0.5 rounded-full">
            Active Recovery App
          </span>
        </div>

        <div className="flex items-center gap-2" id="view-toggles">
          <button
            id="reset-state-button"
            onClick={handleReset}
            title="Reset to Onboarding Tasks"
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-slate-100 hover:bg-slate-700 transition-colors flex items-center gap-2 px-3 text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset Tutorial State</span>
          </button>
        </div>
      </div>

      {/* API Key warning / generic error messages */}
      {apiError && (
        <div className="bg-rose-950/90 border-b border-rose-800 text-rose-200 px-4 py-2.5 text-xs sm:text-sm flex items-center justify-between gap-3" id="error-banner">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{apiError}</span>
          </div>
          <button 
            onClick={() => setApiError(null)}
            className="text-rose-400 hover:text-white underline font-mono text-[10px]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Floating interactive notification toasts */}
      {notification && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 border border-indigo-500 text-slate-100 px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 animate-bounce" id="toast">
          <Sparkles className="w-5 h-5 text-indigo-400" />
          <span className="text-xs sm:text-sm font-medium">{notification}</span>
        </div>
      )}

      {/* Main Content Body */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:py-8 flex flex-col gap-6" id="main-content">
        
        {/* =========================================
            STATE 1: STANDARD VIEW (DASHBOARD)
           ========================================= */}
        {currentView === 'standard' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="standard-view-grid">
            
            {/* Left Column: Panic Input Box & presets */}
            <div className="lg:col-span-7 flex flex-col gap-6" id="panic-input-column">
              
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl" id="panic-box-card">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                      <Zap className="text-indigo-400 w-5 h-5" />
                      Instantly Decompress Overwhelm
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Dump everything currently spinning in your mind. Don't worry about punctuation, spelling, or logic. Our AI engine will extract task structures, a 5-minute easy starting step, and expectation-management drafts.
                    </p>
                  </div>
                </div>

                <form onSubmit={handlePanicSubmit} className="space-y-4" id="panic-form">
                  <div className="relative">
                    <label htmlFor="panicDump" className="block text-xs font-semibold text-slate-300 uppercase tracking-widest mb-2 font-mono">
                      Enter Panic Dump
                    </label>
                    <textarea
                      id="panicDump"
                      className="w-full h-44 bg-slate-950/80 border border-slate-800 rounded-xl p-4 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all font-sans leading-relaxed"
                      placeholder="e.g., 'Oh my god I am totally screwed! I have a client deliverable due in 2 hours but I still need to fix the responsive design, rewrite the CSS configuration, test on mobile, and write them an explanation email. Plus my room is a mess and I haven't eaten and I'm totally panicking!'"
                      value={panicInput}
                      onChange={(e) => setPanicInput(e.target.value)}
                      disabled={isAnalyzing}
                    />
                    <div className="absolute bottom-3 right-3 text-[10px] font-mono text-slate-600">
                      {panicInput.length} chars
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <div className="text-xs text-slate-400 hidden sm:block">
                      ⚡ Automatically parses into tasks, icebreakers, and templates.
                    </div>
                    <button
                      type="submit"
                      disabled={isAnalyzing || !panicInput.trim()}
                      className="w-full sm:w-auto bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-600 text-white font-bold text-sm px-6 py-3 rounded-xl transition-all shadow-lg shadow-indigo-950/50 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {isAnalyzing ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin text-white" />
                          Decompressing via Gemini...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4 text-indigo-200 animate-pulse" />
                          Deconstruct Panic
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {/* Demonstration presets */}
                <div className="mt-6 pt-6 border-t border-slate-800" id="presets-panel">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-2.5 font-mono">
                    Stuck? Or want a quick test? Load a Preset:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {presets.map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => fillPreset(preset.text)}
                        className="text-xs bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 hover:border-slate-700 px-3 py-2 rounded-lg transition-colors text-left"
                      >
                        ⚡ {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Onboarding info card */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex items-start gap-4" id="education-banner">
                <div className="p-3 bg-indigo-950/80 border border-indigo-800/60 rounded-xl text-indigo-400 shrink-0">
                  <HelpCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">How it works</h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Overwhelm floods the brain, blocking planning abilities. <strong>The Last-Minute Life Saver</strong> operates as your external prefrontal cortex: it converts unstructured text dumps into discrete micro-tasks, reveals a non-threatening 5-minute starting action, and drafts expectations-management templates so you can buy yourself some breathing room.
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Task List and active metrics */}
            <div className="lg:col-span-5 flex flex-col gap-6" id="tasks-column">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col h-[610px]" id="task-list-card">
                
                {/* Task List Header */}
                <div className="flex items-center justify-between mb-4 shrink-0 pb-3 border-b border-slate-800" id="task-header">
                  <div>
                    <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                      <Gauge className="w-4 h-4 text-emerald-400" />
                      Active Target List
                    </h3>
                    <p className="text-xs text-slate-400">
                      {tasks.filter(t => t.completed).length} of {tasks.length} tasks resolved
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowAddTask(!showAddTask)}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
                      id="add-manual-task-toggle"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {showAddTask ? "Cancel" : "Add Task"}
                    </button>
                  </div>
                </div>

                {/* Progress Mini Bar */}
                {tasks.length > 0 && (
                  <div className="mb-4 shrink-0" id="progress-meter">
                    <div className="flex justify-between items-center text-[10px] text-slate-500 font-mono mb-1">
                      <span>PROGRESS</span>
                      <span>{Math.round((tasks.filter(t => t.completed).length / tasks.length) * 100)}%</span>
                    </div>
                    <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden border border-slate-800">
                      <div 
                        className="bg-indigo-500 h-full transition-all duration-500"
                        style={{ width: `${(tasks.filter(t => t.completed).length / tasks.length) * 100}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Optional Expandable Manual Task Insertion Form */}
                {showAddTask && (
                  <form onSubmit={handleAddTask} className="bg-slate-950 p-4 rounded-xl border border-slate-800 mb-4 text-xs space-y-3 shrink-0 animate-fadeIn" id="quick-add-form">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="col-span-2">
                        <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-wider mb-1">Task Title *</label>
                        <input
                          id="new-task-title-input"
                          type="text"
                          required
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          placeholder="e.g., Edit main headline styling"
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      
                      <div className="col-span-2">
                        <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-wider mb-1">Description (Optional)</label>
                        <textarea
                          id="new-task-description-input"
                          value={newDesc}
                          onChange={(e) => setNewDesc(e.target.value)}
                          placeholder="What needs to happen?"
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1.5 text-xs text-white h-12 focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-wider mb-1">Urgency</label>
                        <select
                          id="new-task-urgency-select"
                          value={newUrgency}
                          onChange={(e) => setNewUrgency(e.target.value as 'HIGH' | 'MEDIUM' | 'LOW')}
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1.5 text-xs text-white focus:outline-none"
                        >
                          <option value="HIGH">🔥 HIGH</option>
                          <option value="MEDIUM">⚡ MEDIUM</option>
                          <option value="LOW">💤 LOW</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-wider mb-1">Est. Time</label>
                        <input
                          id="new-task-time-input"
                          type="text"
                          value={newEstTime}
                          onChange={(e) => setNewEstTime(e.target.value)}
                          placeholder="15 mins"
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1.5 text-xs text-white focus:outline-none"
                        />
                      </div>

                      <div className="col-span-2">
                        <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-wider mb-1">Category</label>
                        <input
                          id="new-task-category-input"
                          type="text"
                          value={newCategory}
                          onChange={(e) => setNewCategory(e.target.value)}
                          placeholder="General"
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1.5 text-xs text-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="submit"
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-3 py-1.5 rounded transition-colors"
                        id="submit-manual-task"
                      >
                        Create Task
                      </button>
                    </div>
                  </form>
                )}

                {/* Vertical Scrollable List of Tasks */}
                <div className="flex-1 overflow-y-auto pr-1 space-y-3 custom-scrollbar" id="task-cards-container">
                  {tasks.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 bg-slate-950 rounded-xl border border-dashed border-slate-800" id="empty-tasks-placeholder">
                      <CheckCircle className="w-10 h-10 text-slate-700 mb-2.5" />
                      <p className="text-sm font-semibold text-slate-400">No active tasks in scope</p>
                      <p className="text-xs text-slate-600 mt-1 max-w-xs">
                        Enter a raw Panic Dump on the left or create a manual task to populate your recovery action items list.
                      </p>
                    </div>
                  ) : (
                    tasks.map((task) => (
                      <div
                        key={task.id}
                        id={`task-card-${task.id}`}
                        onClick={() => {
                          setExpandedTaskId(expandedTaskId === task.id ? null : task.id);
                        }}
                        className={`p-4 rounded-xl border transition-all flex flex-col gap-2 group cursor-pointer ${
                          task.completed
                            ? 'bg-slate-950/40 border-slate-900 text-slate-500'
                            : 'bg-slate-950 border-slate-800/80 hover:border-indigo-900/50 hover:shadow-lg hover:shadow-slate-950/40'
                        } ${expandedTaskId === task.id ? 'border-indigo-500 bg-indigo-950/10' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-3 w-full">
                          {/* Checkbox button */}
                          <button
                            id={`toggle-task-${task.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleTask(task.id);
                            }}
                            className="mt-0.5 shrink-0 text-slate-600 hover:text-indigo-400 transition-colors"
                            title={task.completed ? "Mark as Incomplete" : "Mark as Complete"}
                          >
                            {task.completed ? (
                              <CheckCircle className="w-5 h-5 text-indigo-500 fill-indigo-950" />
                            ) : (
                              <Circle className="w-5 h-5 text-slate-600" />
                            )}
                          </button>

                          {/* Task text */}
                          <div className="flex-1 min-w-0" id={`task-content-${task.id}`}>
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span className="font-semibold text-sm tracking-tight text-slate-200 line-clamp-2">
                                {task.title}
                              </span>
                              <span className={`text-[9px] uppercase font-bold tracking-widest px-1.5 py-0.5 rounded shrink-0 ${
                                task.urgency === 'HIGH'
                                  ? 'bg-rose-950 text-rose-400 border border-rose-900'
                                  : task.urgency === 'MEDIUM'
                                  ? 'bg-amber-950 text-amber-400 border border-amber-900'
                                  : 'bg-slate-800 text-slate-400'
                              }`}>
                                {task.urgency}
                              </span>
                              {task.category && (
                                <span className="text-[10px] text-slate-400 font-mono bg-slate-900 border border-slate-800 px-1.5 py-0.2 rounded">
                                  {task.category}
                                </span>
                              )}
                            </div>
                            
                            <p className={`text-xs leading-relaxed ${task.completed ? 'text-slate-600 line-through' : 'text-slate-400'}`}>
                              {task.description}
                            </p>

                            {task.estimatedTime && (
                              <div className="mt-2 text-[10px] font-mono text-slate-500 flex items-center gap-1">
                                <span>⏱️ Estimated:</span>
                                <span className="text-slate-400 font-semibold">{task.estimatedTime}</span>
                              </div>
                            )}
                          </div>

                          {/* Delete button */}
                          <button
                            id={`delete-task-${task.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTask(task.id);
                            }}
                            className="text-slate-600 hover:text-rose-400 p-1 rounded hover:bg-slate-900 transition-colors opacity-100 sm:opacity-0 group-hover:opacity-100"
                            title="Delete task"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Icebreaker expand details */}
                        {expandedTaskId === task.id && (
                          <div 
                            className="mt-2 p-3 bg-indigo-950/30 rounded-lg border border-indigo-900/40 text-xs text-slate-300 animate-fadeIn"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center gap-1.5 text-indigo-400 font-bold mb-1.5">
                              <Zap className="w-3.5 h-3.5 text-indigo-400 shrink-0 animate-pulse" />
                              <span>{icebreaker.title || "5-Min Icebreaker Rescue"}</span>
                            </div>
                            <div className="font-mono bg-slate-950/95 p-2.5 rounded border border-slate-900 text-slate-200 leading-relaxed text-xs break-words whitespace-pre-wrap">
                              {icebreaker.step}
                            </div>
                            {icebreaker.whyItWorks && (
                              <p className="mt-2 text-[11px] text-slate-400 italic leading-relaxed">
                                💡 {icebreaker.whyItWorks}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {/* State notification indicator */}
                <div className="mt-4 pt-3 border-t border-slate-800 shrink-0 text-center flex items-center justify-between text-xs text-slate-500" id="task-footer-bar">
                  <span className="flex items-center gap-1">
                    {highUrgencyCount > 0 ? (
                      <>
                        <AlertCircle className="w-3.5 h-3.5 text-rose-500 animate-pulse" />
                        <span className="text-rose-400 font-semibold">{highUrgencyCount} critical tasks left</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                        <span>No high-urgency bottlenecks</span>
                      </>
                    )}
                  </span>
                  
                  {/* Alert button to view solution center */}
                  <button 
                    onClick={() => setCurrentView('crisis')}
                    className="text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 text-[11px]"
                    id="crisis-helper-btn"
                  >
                    View Mitigation Drafts &rarr;
                  </button>
                </div>

              </div>
            </div>

          </div>
        )}

        {/* =========================================
            STATE 2: CRISIS ACTION CENTRE VIEW
           ========================================= */}
        {currentView === 'crisis' && (
          <div className="w-full max-w-4xl mx-auto py-4 sm:py-8 flex flex-col justify-center items-center min-h-[70vh]" id="crisis-view-container">
            
            {/* Header intro of crisis room */}
            <div className="text-center mb-6 max-w-2xl" id="crisis-view-header">
              <div className="inline-flex items-center gap-2 bg-rose-950/70 text-rose-400 border border-rose-800 text-xs font-semibold px-3 py-1 rounded-full mb-3 uppercase tracking-wider animate-pulse">
                <AlertOctagon className="w-4 h-4 text-rose-500" />
                Emergency Expectation Management
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Crisis Action Center
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-2">
                When anxiety blocks work, standard plans fail. Focus on these two tools first. Start the tiny icebreaker, copy the extension request draft to buy you 24 hours, then tackle the dashboard.
              </p>
            </div>

            {/* 2. One single, high-visibility card with a thick red accent border */}
            <div 
              id="crisis-card-single"
              className="w-full bg-slate-900 border-4 border-rose-600 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-rose-950/20 relative overflow-hidden"
            >
              {/* Corner badge highlight */}
              <div className="absolute top-0 right-0 bg-rose-600 text-slate-950 text-[10px] uppercase font-black px-4 py-1.5 rounded-bl-xl tracking-wider select-none font-mono">
                Triage Zone
              </div>

              <div className={`grid grid-cols-1 ${isCompletionPossible ? 'md:grid-cols-2' : ''} gap-6 sm:gap-8`} id="crisis-card-grid">
                
                {isCompletionPossible && (
                  /* Text Area 1: The 5-Minute Icebreaker Step */
                  <div className="flex flex-col h-full" id="icebreaker-section">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="p-2 bg-rose-950 text-rose-400 rounded-lg border border-rose-900 shrink-0">
                        <Zap className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white tracking-tight">
                          1. 5-Min Icebreaker Step
                        </h3>
                        <p className="text-[11px] text-rose-400 font-medium">Bypass paralysis immediately</p>
                      </div>
                    </div>

                    <div className="flex-1 flex flex-col gap-3">
                      {/* Header displaying the title generated */}
                      <div className="bg-slate-950 px-3 py-2.5 rounded-lg border border-slate-800 text-xs" id="icebreaker-head">
                        <span className="text-[10px] text-slate-500 font-mono block uppercase tracking-wider">AI RECOMMENDATION:</span>
                        <strong className="text-indigo-400 text-sm font-semibold">{icebreaker.title || "Quick Start Steps"}</strong>
                      </div>

                      <textarea
                        id="crisis-icebreaker-textarea"
                        readOnly
                        className="w-full h-44 bg-slate-950/90 border border-rose-950/80 rounded-xl p-3 text-xs leading-relaxed text-slate-200 resize-none focus:outline-none font-mono"
                        value={`[RECOMMENDED ACTION]\n${icebreaker.step}\n\n[PSYCHOLOGY BEHIND THIS]\n${icebreaker.whyItWorks}`}
                      />
                      
                      <p className="text-[11px] text-slate-500 italic">
                        💡 Pro-tip: Do not look at the main list of tasks. Complete ONLY this step first. Your amygdala needs an easy win.
                      </p>
                    </div>
                  </div>
                )}

                {/* Text Area 2: Extension/Mitigation Email Draft with Copy to Clipboard */}
                <div className="flex flex-col h-full" id="email-section">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-rose-950 text-rose-400 rounded-lg border border-rose-900 shrink-0">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white tracking-tight">
                          2. Mitigation Email Draft
                        </h3>
                        <p className="text-[11px] text-rose-400 font-medium">Buy yourself breathing room</p>
                      </div>
                    </div>

                    {/* Copy to Clipboard Button next to text area */}
                    <button
                      id="copy-email-button"
                      onClick={handleCopyToClipboard}
                      className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shadow"
                      title="Copy to clipboard"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-300 animate-scale" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Clipboard className="w-3.5 h-3.5" />
                          <span>Copy Draft</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex-1 flex flex-col gap-3">
                    {/* Header indicating likely recipient */}
                    <div className="bg-slate-950 px-3 py-2 rounded-lg border border-slate-800 text-xs flex justify-between items-center" id="email-head">
                      <div>
                        <span className="text-[10px] text-slate-500 font-mono block uppercase tracking-wider">LIKELY RECIPIENT:</span>
                        <span className="text-slate-300 font-semibold font-mono text-xs capitalize">{emailDraft.recipient || "Supervisor / Client"}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        Subject: <span className="text-indigo-300 font-sans font-medium">{emailDraft.subject}</span>
                      </div>
                    </div>

                    <textarea
                      id="crisis-email-textarea"
                      className="w-full h-44 bg-slate-950/90 border border-rose-950/80 rounded-xl p-3 text-xs leading-relaxed text-slate-200 resize-y focus:outline-none"
                      value={emailDraft.body}
                      onChange={(e) => setEmailDraft({ ...emailDraft, body: e.target.value })}
                      placeholder="Email body template loading..."
                    />
                    
                    <p className="text-[11px] text-slate-500 italic">
                      ✉️ Feel free to edit this text field directly. Fill in details like dates/names, and hit "Copy Draft".
                    </p>
                  </div>
                </div>

              </div>

              {/* Action buttons footer for returning to dashboard */}
              <div className="mt-8 pt-6 border-t border-slate-800 flex flex-wrap gap-4 items-center justify-between" id="crisis-card-footer">
                <div className="text-xs text-slate-400">
                  ⚠️ Remember: requesting an extra day is standard. Your health is more important than perfect delivery.
                </div>
                
                <button
                  id="crisis-return-to-standard"
                  onClick={() => setCurrentView('standard')}
                  className="bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition-all border border-slate-700"
                >
                  &larr; Back to Dashboard
                </button>
              </div>

            </div>

            {/* Backtrack advice */}
            <div className="mt-6 text-center text-xs text-slate-500" id="crisis-disclaimer">
              Powered by Google Gemini 3.5 Flash de-escalation models.
            </div>

          </div>
        )}

      </main>

      {/* Footer credits */}
      <footer className="mt-auto border-t border-slate-900 bg-slate-950 py-6 px-4" id="global-footer">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-slate-500 font-mono">
          <div>
            &copy; 2026 The Last-Minute Life Saver. All rights reserved.
          </div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Status: Live & Connected
            </span>
            <button 
              onClick={async () => {
                const res = await fetch("/api/state");
                const state = await res.json();
                alert(`Tasks in active pool: ${state.tasks.length}`);
              }}
              className="text-slate-500 hover:text-slate-300 transition-colors underline"
            >
              Verify Endpoint Sync
            </button>
          </div>
        </div>
      </footer>

    </div>
  );
}
