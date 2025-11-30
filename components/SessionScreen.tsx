import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { Mic, MicOff, Video, VideoOff, PhoneOff, User, Monitor, ThumbsUp, ThumbsDown } from 'lucide-react';
import { InterviewTopic, SessionStatus, Language } from '../types';
import { createAudioBlob, decodeAudioData, base64ToUint8Array, arrayBufferToBase64 } from '../utils/audio';
import Visualizer from './Visualizer';

interface SessionScreenProps {
  topic: InterviewTopic;
  language: Language;
  onEndSession: () => void;
}

const SessionScreen: React.FC<SessionScreenProps> = ({ topic, language, onEndSession }) => {
  const [status, setStatus] = useState<SessionStatus>(SessionStatus.CONNECTING);
  const [isMicOn, setIsMicOn] = useState(true);
  const [isCamOn, setIsCamOn] = useState(true);
  const [aiVolume, setAiVolume] = useState(0); // For visualizer
  
  // Feedback State
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState<'up' | 'down' | null>(null);
  const [feedbackComment, setFeedbackComment] = useState('');

  // Refs for media management
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  // Refs for Audio (Input/Output)
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  
  // Refs for API Session
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const frameIntervalRef = useRef<number | null>(null);

  // Initialize Session
  useEffect(() => {
    let mounted = true;

    const initSession = async () => {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        
        // 1. Setup Audio Contexts
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioContextClass({ sampleRate: 24000 }); // Output rate
        audioContextRef.current = ctx;

        // 2. Get User Media
        const stream = await navigator.mediaDevices.getUserMedia({ 
          audio: {
            sampleRate: 16000,
            channelCount: 1,
          }, 
          video: {
            width: 640,
            height: 480,
            frameRate: 10 
          } 
        });
        streamRef.current = stream;

        // Display video
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }

        // 3. Connect to Gemini Live
        const sessionPromise = ai.live.connect({
          model: 'gemini-2.5-flash-native-audio-preview-09-2025',
          config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction: `You are an expert technical interviewer specializing in ${topic}. 
            Your goal is to conduct a professional yet friendly job interview.
            The user has selected to communicate in ${language}. 
            
            IMPORTANT:
            1. You MUST speak ONLY in ${language} (unless a specific technical term is commonly used in English).
            2. IMMEDIATELY upon connection, start the conversation yourself. Do not wait for the user.
            3. Start by welcoming the candidate in ${language} and asking them to introduce themselves.
            
            Then proceed with technical questions relevant to ${topic}.
            Listen carefully to their answers. If they are correct, move to the next topic.
            If they struggle, provide a small hint.
            Keep your responses concise and conversational.
            Do not output markdown code blocks, just speak naturally.`,
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
            },
          },
          callbacks: {
            onopen: () => {
              if (mounted) setStatus(SessionStatus.ACTIVE);
              console.log("Session Opened");
              setupAudioInput(stream, ctx);
              setupVideoInput();
            },
            onmessage: async (msg: LiveServerMessage) => {
              // Handle Audio Output
              const audioData = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
              if (audioData) {
                await playAudioChunk(audioData, ctx);
              }
            },
            onclose: () => {
              console.log("Session Closed");
              if (mounted) setStatus(SessionStatus.ENDED);
            },
            onerror: (err) => {
              console.error("Session Error", err);
              if (mounted) setStatus(SessionStatus.ERROR);
            }
          }
        });

        sessionPromiseRef.current = sessionPromise;

      } catch (e) {
        console.error("Failed to initialize session", e);
        setStatus(SessionStatus.ERROR);
      }
    };

    initSession();

    return () => {
      mounted = false;
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic, language]);

  // Audio Input Handling
  const setupAudioInput = (stream: MediaStream, ctx: AudioContext) => {
    // Create a separate context for input to control sample rate better if needed, 
    // but here we use the specific config in getUserMedia and manual downsampling if required.
    // However, Gemini expects 16kHz PCM.
    
    // We use a separate context for recording to ensure 16kHz input if possible, 
    // or we downsample. For simplicity in this demo, we assume the input context matches or we trust the processor.
    // Actually, let's use a dedicated input context to be safe.
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    const inputCtx = new AudioContextClass({ sampleRate: 16000 });
    
    const source = inputCtx.createMediaStreamSource(stream);
    const processor = inputCtx.createScriptProcessor(4096, 1, 1);
    
    processor.onaudioprocess = (e) => {
      if (!isMicOn) return; // Mute logic
      
      const inputData = e.inputBuffer.getChannelData(0);
      const pcmBlob = createAudioBlob(inputData);
      
      sessionPromiseRef.current?.then((session: any) => {
        session.sendRealtimeInput({ media: pcmBlob });
      });
    };

    source.connect(processor);
    processor.connect(inputCtx.destination);
    
    inputSourceRef.current = source;
    processorRef.current = processor;
  };

  // Video Input Handling
  const setupVideoInput = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Send frame every 1000ms (1fps) to save bandwidth/tokens while keeping presence
    frameIntervalRef.current = window.setInterval(async () => {
      if (!isCamOn || video.paused || video.ended) return;

      canvas.width = video.videoWidth * 0.5; // Downscale slightly
      canvas.height = video.videoHeight * 0.5;
      
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      const base64 = canvas.toDataURL('image/jpeg', 0.6).split(',')[1];
      
      sessionPromiseRef.current?.then((session: any) => {
        session.sendRealtimeInput({
          media: {
            mimeType: 'image/jpeg',
            data: base64
          }
        });
      });

    }, 1000); 
  };

  // Audio Output Handling
  const playAudioChunk = async (base64Audio: string, ctx: AudioContext) => {
    try {
      const arrayBuffer = base64ToUint8Array(base64Audio);
      const audioBuffer = await decodeAudioData(arrayBuffer, ctx);
      
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);

      // Simple visualizer volume trigger
      setAiVolume(0.8); // Spike volume
      setTimeout(() => setAiVolume(0.1), audioBuffer.duration * 1000); // Drop after duration

      const currentTime = ctx.currentTime;
      if (nextStartTimeRef.current < currentTime) {
        nextStartTimeRef.current = currentTime;
      }

      source.start(nextStartTimeRef.current);
      nextStartTimeRef.current += audioBuffer.duration;

    } catch (e) {
      console.error("Error playing audio", e);
    }
  };

  const cleanup = () => {
    if (frameIntervalRef.current) clearInterval(frameIntervalRef.current);
    
    if (processorRef.current) {
        processorRef.current.disconnect();
        processorRef.current = null;
    }
    if (inputSourceRef.current) {
        inputSourceRef.current.disconnect();
        inputSourceRef.current = null;
    }
    
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    
    sessionPromiseRef.current?.then((session: any) => {
       // Unfortunately session.close() isn't always documented in the main block but typically exists.
       // The guidance says "session.close()".
       try { session.close(); } catch(e) {}
    });
  };

  const toggleMic = () => {
    setIsMicOn(prev => !prev);
  };

  const toggleCam = () => {
    setIsCamOn(prev => {
        const newState = !prev;
        if (streamRef.current) {
            streamRef.current.getVideoTracks().forEach(track => track.enabled = newState);
        }
        return newState;
    });
  };

  const handleEndInteraction = () => {
    cleanup();
    setIsMicOn(false);
    setIsCamOn(false);
    setStatus(SessionStatus.ENDED);
    setShowFeedback(true);
  };

  const submitFeedback = () => {
    // In a real application, you would send this to your backend
    console.log("Feedback Submitted:", { rating: feedbackRating, comment: feedbackComment });
    onEndSession();
  };

  return (
    <div className="relative h-screen w-full flex flex-col bg-slate-900 overflow-hidden">
      {/* Header */}
      <header className="absolute top-0 left-0 right-0 p-6 z-10 flex justify-between items-center bg-gradient-to-b from-slate-900/80 to-transparent">
        <div className="flex items-center gap-2">
           <div className="bg-indigo-600 p-2 rounded-lg">
             <Monitor className="w-5 h-5 text-white" />
           </div>
           <div>
             <h1 className="text-white font-bold text-lg">TechInterview.ai</h1>
             <p className="text-indigo-300 text-xs font-medium uppercase tracking-wider">{topic} • {language}</p>
           </div>
        </div>
        <div className="flex items-center gap-3">
            <span className={`flex h-3 w-3 rounded-full ${status === SessionStatus.ACTIVE ? 'bg-green-500 animate-pulse' : 'bg-yellow-500'}`}></span>
            <span className="text-slate-300 text-sm font-medium">{status}</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col md:flex-row relative">
        
        {/* AI Avatar / Visualizer Area */}
        <div className="flex-1 flex items-center justify-center relative bg-gradient-to-br from-indigo-900 via-slate-900 to-purple-900">
           {/* Visualizer Circle */}
           <div className="w-64 h-64 md:w-96 md:h-96 relative">
              <Visualizer isActive={status === SessionStatus.ACTIVE} volume={aiVolume} color="#818cf8" />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                 <div className="bg-indigo-500/10 backdrop-blur-sm rounded-full p-8 border border-indigo-500/20 shadow-[0_0_50px_rgba(99,102,241,0.2)]">
                     <Monitor className="w-16 h-16 text-indigo-400 opacity-80" />
                 </div>
              </div>
           </div>
           
           {/* Status Text Overlay */}
           {status === SessionStatus.CONNECTING && (
               <div className="absolute bottom-1/4 animate-pulse text-indigo-300 font-medium">
                   Connecting to Interviewer...
               </div>
           )}
           {status === SessionStatus.ERROR && (
               <div className="absolute bottom-1/4 text-red-400 font-medium bg-red-900/20 px-4 py-2 rounded-lg border border-red-500/30">
                   Connection Error. Please refresh.
               </div>
           )}
        </div>

        {/* User Camera View (Picture in Picture style on Desktop, Split on Mobile) */}
        <div className="absolute top-24 right-6 w-48 h-36 md:w-80 md:h-60 bg-black rounded-xl overflow-hidden shadow-2xl border border-slate-700 z-20 transition-all hover:scale-105 group">
             <video 
                ref={videoRef} 
                className={`w-full h-full object-cover transform scale-x-[-1] ${!isCamOn && 'opacity-0'}`} 
                muted 
                playsInline 
             />
             <canvas ref={canvasRef} className="hidden" />
             
             {!isCamOn && (
                 <div className="absolute inset-0 flex items-center justify-center bg-slate-800">
                     <User className="w-12 h-12 text-slate-500" />
                 </div>
             )}
             
             <div className="absolute bottom-2 left-2 bg-black/50 backdrop-blur-md px-2 py-1 rounded text-xs text-white flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <span className={`w-2 h-2 rounded-full ${isMicOn ? 'bg-green-500' : 'bg-red-500'}`}></span>
                You
             </div>
        </div>

      </main>

      {/* Control Bar */}
      <footer className="h-24 bg-slate-900/80 backdrop-blur-md border-t border-slate-800 flex items-center justify-center gap-6 z-30">
        
        <button 
           onClick={toggleMic}
           disabled={status === SessionStatus.ENDED}
           className={`p-4 rounded-full transition-all duration-300 ${isMicOn ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-red-500/20 text-red-500 border border-red-500/50'} ${status === SessionStatus.ENDED && 'opacity-50 cursor-not-allowed'}`}
        >
          {isMicOn ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6" />}
        </button>

        <button 
           onClick={handleEndInteraction}
           disabled={status === SessionStatus.ENDED}
           className={`px-8 py-4 bg-red-600 hover:bg-red-700 text-white rounded-full font-bold shadow-lg shadow-red-900/20 transform transition hover:scale-105 flex items-center gap-2 ${status === SessionStatus.ENDED && 'opacity-50 cursor-not-allowed'}`}
        >
          <PhoneOff className="w-5 h-5" />
          <span>End Interview</span>
        </button>

        <button 
           onClick={toggleCam}
           disabled={status === SessionStatus.ENDED}
           className={`p-4 rounded-full transition-all duration-300 ${isCamOn ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-red-500/20 text-red-500 border border-red-500/50'} ${status === SessionStatus.ENDED && 'opacity-50 cursor-not-allowed'}`}
        >
          {isCamOn ? <Video className="w-6 h-6" /> : <VideoOff className="w-6 h-6" />}
        </button>
      </footer>

      {/* Feedback Modal */}
      {showFeedback && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/95 backdrop-blur-md animate-in fade-in duration-300">
           <div className="bg-slate-800 border border-slate-700 p-8 rounded-3xl max-w-md w-full shadow-2xl relative overflow-hidden">
             
             {/* Decorative background glow */}
             <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/20 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>

             <h2 className="text-2xl font-bold text-white mb-2 text-center">Interview Complete</h2>
             <p className="text-slate-400 text-center mb-8">How would you rate your interviewer?</p>
             
             <div className="flex justify-center gap-6 mb-8">
                 <button 
                    onClick={() => setFeedbackRating('up')}
                    className={`p-6 rounded-2xl transition-all duration-200 border-2 ${feedbackRating === 'up' ? 'bg-green-500/20 border-green-500 text-green-400 scale-105 shadow-[0_0_20px_rgba(34,197,94,0.3)]' : 'bg-slate-700/50 border-transparent text-slate-400 hover:bg-slate-700 hover:border-slate-600'}`}
                 >
                    <ThumbsUp className="w-10 h-10" />
                 </button>
                 <button 
                    onClick={() => setFeedbackRating('down')}
                    className={`p-6 rounded-2xl transition-all duration-200 border-2 ${feedbackRating === 'down' ? 'bg-red-500/20 border-red-500 text-red-400 scale-105 shadow-[0_0_20px_rgba(239,68,68,0.3)]' : 'bg-slate-700/50 border-transparent text-slate-400 hover:bg-slate-700 hover:border-slate-600'}`}
                 >
                    <ThumbsDown className="w-10 h-10" />
                 </button>
             </div>

             <textarea 
                className="w-full bg-slate-900/80 border border-slate-700 rounded-xl p-4 text-white placeholder-slate-500 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none h-32 mb-6 transition-all"
                placeholder="Any specific feedback about the AI's performance? (Optional)"
                value={feedbackComment}
                onChange={(e) => setFeedbackComment(e.target.value)}
             />

             <div className="flex gap-3">
                 <button 
                    onClick={onEndSession}
                    className="flex-1 py-3.5 text-slate-400 font-medium hover:text-white transition-colors hover:bg-slate-800 rounded-xl"
                 >
                    Skip
                 </button>
                 <button 
                    onClick={submitFeedback}
                    className="flex-1 py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl font-bold shadow-lg shadow-indigo-900/20 transition-all hover:scale-[1.02] active:scale-95"
                 >
                    Submit Feedback
                 </button>
             </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default SessionScreen;